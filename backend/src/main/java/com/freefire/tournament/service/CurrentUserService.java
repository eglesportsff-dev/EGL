package com.freefire.tournament.service;

import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CurrentUserService {
    private static final long ACTIVITY_TOUCH_INTERVAL_MS = 300_000L; // 5 minutes
    private static final int MAX_TRACKED_USERS = 5000;

    private final UserRepository users;
    private final Map<Long, Long> lastActivityTouchMs = new ConcurrentHashMap<>();

    public CurrentUserService(UserRepository users) {
        this.users = users;
    }

    @Transactional
    public User get() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = users.findByEmail(email).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Unauthorized"));

        if (user.getRole() == Role.USER) {
            long nowMs = System.currentTimeMillis();
            Long lastTouched = lastActivityTouchMs.get(user.getId());
            if (lastTouched == null || nowMs - lastTouched >= ACTIVITY_TOUCH_INTERVAL_MS) {
                Instant dbLast = user.getLastActivityAt();
                Instant now = Instant.now();
                if (lastActivityTouchMs.size() >= MAX_TRACKED_USERS) {
                    lastActivityTouchMs.clear();
                }
                lastActivityTouchMs.put(user.getId(), nowMs);
                if (dbLast == null || dbLast.isBefore(now.minusSeconds(300))) {
                    users.updateLastActivityAt(user.getId(), now);
                    user.setLastActivityAt(now);
                }
            }
        }
        return user;
    }
}
