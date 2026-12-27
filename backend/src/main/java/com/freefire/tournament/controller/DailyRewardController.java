package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.DailyClaimRequest;
import com.freefire.tournament.dto.AppDtos.DailyClaimResponse;
import com.freefire.tournament.dto.AppDtos.DailyRewardsSummary;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.DailyRewardService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rewards")
public class DailyRewardController {
    private final DailyRewardService dailyRewardService;
    private final CurrentUserService currentUser;

    public DailyRewardController(DailyRewardService dailyRewardService, CurrentUserService currentUser) {
        this.dailyRewardService = dailyRewardService;
        this.currentUser = currentUser;
    }

    @GetMapping("/daily")
    public DailyRewardsSummary getDaily() {
        return dailyRewardService.getDailyRewards(currentUser.get());
    }

    @PostMapping("/daily/claim")
    public DailyClaimResponse claimDaily(@Valid @RequestBody DailyClaimRequest request) {
        return dailyRewardService.claimTask(currentUser.get(), request.taskKey());
    }
}
