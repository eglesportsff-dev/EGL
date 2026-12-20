package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.ActivePlayerRow;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.PlayerService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.List;
import java.util.Map;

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

    @GetMapping("/{userId}/screenshot")
    public ResponseEntity<Map<String, String>> screenshot(@PathVariable Long userId) {
        String url = playerService.getPlayerScreenshot(userId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                .body(Map.of("screenshotUrl", url));
    }
}
