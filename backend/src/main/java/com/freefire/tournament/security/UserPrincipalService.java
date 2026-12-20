package com.freefire.tournament.security;

import com.freefire.tournament.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class UserPrincipalService implements UserDetailsService {
    private static final long CACHE_TTL_MS = 300_000L; // 5 minutes
    private static final int MAX_CACHE_ENTRIES = 2000;

    private record CachedPrincipal(UserDetails details, long expiresAtMs) {}

    private final UserRepository users;
    private final Map<String, CachedPrincipal> cache = new ConcurrentHashMap<>();

    public UserPrincipalService(UserRepository users) {
        this.users = users;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        String key = email == null ? "" : email.toLowerCase();
        long now = System.currentTimeMillis();
        CachedPrincipal hit = cache.get(key);
        if (hit != null && hit.expiresAtMs() > now) {
            return hit.details();
        }

        var user = users.findAuthViewByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
        UserDetails details = new org.springframework.security.core.userdetails.User(
                user.getEmail(),
                user.getPasswordHash(),
                user.isEmailVerified(),
                true,
                true,
                true,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        );
        if (cache.size() >= MAX_CACHE_ENTRIES) {
            cache.clear();
        }
        cache.put(key, new CachedPrincipal(details, now + CACHE_TTL_MS));
        return details;
    }

    public void evict(String email) {
        if (email != null) {
            cache.remove(email.toLowerCase());
        }
    }
}
