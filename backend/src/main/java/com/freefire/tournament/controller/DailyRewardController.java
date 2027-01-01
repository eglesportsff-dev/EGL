package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.ConvertStarsResponse;
import com.freefire.tournament.dto.AppDtos.DailyClaimRequest;
import com.freefire.tournament.dto.AppDtos.DailyClaimResponse;
import com.freefire.tournament.dto.AppDtos.DailyRewardsSummary;
import com.freefire.tournament.dto.AppDtos.RewardWheelState;
import com.freefire.tournament.dto.AppDtos.WheelSpinResponse;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.DailyRewardService;
import com.freefire.tournament.service.RewardWheelService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rewards")
public class DailyRewardController {
    private final DailyRewardService dailyRewardService;
    private final RewardWheelService rewardWheelService;
    private final CurrentUserService currentUser;

    public DailyRewardController(
            DailyRewardService dailyRewardService,
            RewardWheelService rewardWheelService,
            CurrentUserService currentUser) {
        this.dailyRewardService = dailyRewardService;
        this.rewardWheelService = rewardWheelService;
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

    @GetMapping("/wheel")
    public RewardWheelState getWheel() {
        return rewardWheelService.getWheelState(currentUser.get());
    }

    @PostMapping("/wheel/spin")
    public WheelSpinResponse spinWheel() {
        return rewardWheelService.spin(currentUser.get());
    }

    @PostMapping("/stars/convert")
    public ConvertStarsResponse convertStars() {
        return rewardWheelService.convertStars(currentUser.get());
    }
}
