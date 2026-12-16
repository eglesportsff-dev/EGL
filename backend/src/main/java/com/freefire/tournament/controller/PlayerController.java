package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.ActivePlayerRow;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.PlayerService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/players")
public class PlayerController {
    private final PlayerService playerService;
    private final CurrentUserService currentUser;

    public PlayerController(PlayerService playerService, CurrentUserService currentUser) {
        this.playerService = playerService;
        this.currentUser = currentUser;
    }

    @GetMapping("/active")
    public List<ActivePlayerRow> getActivePlayers(@RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "10") int size,
                                                  @RequestParam(required = false) String q) {
        com.freefire.tournament.entity.User loggedInUser = null;
        try {
            loggedInUser = currentUser.get();
        } catch (Exception e) {
            // Ignore if unauthorized
        }
        return playerService.getActivePlayers(page, size, q, loggedInUser);
    }
}
