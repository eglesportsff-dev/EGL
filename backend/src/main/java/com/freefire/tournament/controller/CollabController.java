package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.CollabDashboardResponse;
import com.freefire.tournament.service.CollabService;
import com.freefire.tournament.service.CurrentUserService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/collab")
public class CollabController {
    private final CollabService collabService;
    private final CurrentUserService currentUser;

    public CollabController(CollabService collabService, CurrentUserService currentUser) {
        this.collabService = collabService;
        this.currentUser = currentUser;
    }

    @GetMapping("/dashboard")
    public CollabDashboardResponse dashboard(@RequestParam(defaultValue = "all") String range,
                                             @RequestParam(required = false) String q,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return collabService.getMyDashboard(currentUser.get(), range, q, page, size);
    }
}
