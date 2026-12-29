package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.LobbyPointRuleDto;
import com.freefire.tournament.dto.AppDtos.LobbyPointRuleRequest;
import com.freefire.tournament.entity.GameMatch;
import com.freefire.tournament.entity.GameType;
import com.freefire.tournament.entity.LobbyPointRule;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.LobbyPointRuleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
public class LobbyRuleService {
    private static final long CACHE_TTL_MS = 60_000L;

    private final LobbyPointRuleRepository rules;
    private volatile List<LobbyPointRuleDto> cachedActiveRules;
    private volatile long cacheExpiresAtMs;

    public LobbyRuleService(LobbyPointRuleRepository rules) {
        this.rules = rules;
    }

    @Transactional(readOnly = true)
    public List<LobbyPointRuleDto> getAllRules() {
        return rules.findAllByOrderByMinTotalPointsAsc().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LobbyPointRuleDto> getActiveRules() {
        long now = System.currentTimeMillis();
        List<LobbyPointRuleDto> hit = cachedActiveRules;
        if (hit != null && cacheExpiresAtMs > now) {
            return hit;
        }
        List<LobbyPointRuleDto> loaded = List.copyOf(rules.findByActiveTrueOrderByMinTotalPointsAsc().stream()
                .map(this::toDto)
                .toList());
        cachedActiveRules = loaded;
        cacheExpiresAtMs = now + CACHE_TTL_MS;
        return loaded;
    }

    public void evictCache() {
        cachedActiveRules = null;
        cacheExpiresAtMs = 0L;
    }

    @Transactional
    public List<LobbyPointRuleDto> createRule(LobbyPointRuleRequest request) {
        LobbyPointRule rule = new LobbyPointRule();
        rule.setMinTotalPoints(safeAmount(request.minTotalPoints()));
        rule.setMinEntryFee(safeAmount(request.minEntryFee()));
        rule.setActive(request.active() == null || request.active());
        rule.setUpdatedAt(Instant.now());
        rules.save(rule);
        evictCache();
        return getAllRules();
    }

    @Transactional
    public List<LobbyPointRuleDto> updateRule(Long id, LobbyPointRuleRequest request) {
        LobbyPointRule rule = rules.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Lobby point rule not found"));
        rule.setMinTotalPoints(safeAmount(request.minTotalPoints()));
        rule.setMinEntryFee(safeAmount(request.minEntryFee()));
        if (request.active() != null) {
            rule.setActive(request.active());
        }
        rule.setUpdatedAt(Instant.now());
        rules.save(rule);
        evictCache();
        return getAllRules();
    }

    @Transactional
    public List<LobbyPointRuleDto> toggleRule(Long id) {
        LobbyPointRule rule = rules.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Lobby point rule not found"));
        rule.setActive(!rule.isActive());
        rule.setUpdatedAt(Instant.now());
        rules.save(rule);
        evictCache();
        return getAllRules();
    }

    @Transactional
    public List<LobbyPointRuleDto> deleteRule(Long id) {
        if (!rules.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Lobby point rule not found");
        }
        rules.deleteById(id);
        evictCache();
        return getAllRules();
    }

    public void validatePlayerForMatch(GameMatch match, User player, boolean isSelf) {
        if (match == null || player == null) {
            return;
        }
        GameType type = match.getGameType();
        if (type != GameType.CLASH_SQUAD && type != GameType.LONE_WOLF) {
            return;
        }

        BigDecimal playerTotalPoints = safeAmount(player.getWinningPoints());
        Optional<LobbyPointRuleDto> strictestOpt = getActiveRules().stream()
                .filter(rule -> playerTotalPoints.compareTo(safeAmount(rule.minTotalPoints())) > 0)
                .max(Comparator.comparing((LobbyPointRuleDto r) -> safeAmount(r.minEntryFee()))
                        .thenComparing(r -> safeAmount(r.minTotalPoints())));

        if (strictestOpt.isEmpty()) {
            return;
        }

        LobbyPointRuleDto rule = strictestOpt.get();
        BigDecimal entryFee = safeAmount(match.getEntryFee());
        if (entryFee.compareTo(safeAmount(rule.minEntryFee())) >= 0) {
            return;
        }

        String modeLabel = type == GameType.CLASH_SQUAD ? "Clash Squad" : "Lone Wolf";
        String totalPtsText = formatNumber(playerTotalPoints);
        String thresholdText = formatNumber(rule.minTotalPoints());
        String minFeeText = formatNumber(rule.minEntryFee());

        if (isSelf) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "You are not able to join this lobby because your total points (" + totalPtsText
                            + " PTS) are above " + thresholdText + " PTS. To give new players a fair chance to participate, "
                            + "players above " + thresholdText + " PTS can only join " + modeLabel
                            + " lobbies of ₹" + minFeeText + " or above.");
        }

        String playerUid = player.getGameUid() == null || player.getGameUid().isBlank()
                ? player.getUid()
                : player.getGameUid();
        throw new ApiException(
                HttpStatus.BAD_REQUEST,
                "Player " + player.getUsername() + " (" + playerUid + ") cannot join this lobby because their total points ("
                        + totalPtsText + " PTS) are above " + thresholdText
                        + " PTS. Only " + modeLabel + " lobbies of ₹" + minFeeText
                        + " or above are allowed so new players get a chance to participate.");
    }

    private LobbyPointRuleDto toDto(LobbyPointRule rule) {
        return new LobbyPointRuleDto(
                rule.getId(),
                safeAmount(rule.getMinTotalPoints()),
                safeAmount(rule.getMinEntryFee()),
                rule.isActive(),
                rule.getUpdatedAt());
    }

    private BigDecimal safeAmount(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private String formatNumber(BigDecimal value) {
        if (value == null) {
            return "0";
        }
        BigDecimal stripped = value.stripTrailingZeros();
        return stripped.scale() <= 0 ? stripped.toPlainString() : value.toPlainString();
    }
}
