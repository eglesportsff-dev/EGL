package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.PlayerReferralSummary;
import com.freefire.tournament.dto.AppDtos.ReferralClaimResponse;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.PlayerReferralService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/referrals")
public class PlayerReferralController {
    private final PlayerReferralService referralService;
    private final CurrentUserService currentUser;

    public PlayerReferralController(PlayerReferralService referralService, CurrentUserService currentUser) {
        this.referralService = referralService;
        this.currentUser = currentUser;
    }

    @GetMapping("/me")
    public PlayerReferralSummary me() {
        return referralService.summary(currentUser.get());
    }

    @PostMapping("/claim-welcome")
    public ReferralClaimResponse claimWelcome() {
        return referralService.claimWelcomeBonus(currentUser.get());
    }

    @PostMapping("/{referralId}/collect")
    public ReferralClaimResponse collect(@PathVariable Long referralId) {
        return referralService.collectReward(referralId, currentUser.get());
    }

    @PostMapping("/collect-all")
    public ReferralClaimResponse collectAll() {
        return referralService.collectAll(currentUser.get());
    }
}
