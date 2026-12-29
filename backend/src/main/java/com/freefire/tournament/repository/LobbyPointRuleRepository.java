package com.freefire.tournament.repository;

import com.freefire.tournament.entity.LobbyPointRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LobbyPointRuleRepository extends JpaRepository<LobbyPointRule, Long> {
    List<LobbyPointRule> findAllByOrderByMinTotalPointsAsc();

    List<LobbyPointRule> findByActiveTrueOrderByMinTotalPointsAsc();
}
