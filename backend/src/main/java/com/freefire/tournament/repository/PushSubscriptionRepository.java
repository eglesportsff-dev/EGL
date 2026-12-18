package com.freefire.tournament.repository;

import com.freefire.tournament.entity.PushSubscription;
import com.freefire.tournament.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {
    List<PushSubscription> findByUserId(Long userId);
    long countByUserId(Long userId);
    Optional<PushSubscription> findByEndpoint(String endpoint);
    void deleteByEndpoint(String endpoint);

    @Query("SELECT p FROM PushSubscription p WHERE p.user.id IN :userIds")
    List<PushSubscription> findByUserIdIn(@Param("userIds") Collection<Long> userIds);

    @Query("SELECT p FROM PushSubscription p WHERE p.user.role = :role AND p.user.emailVerified = true")
    List<PushSubscription> findVerifiedByUserRole(@Param("role") Role role);

    @Query("SELECT p FROM PushSubscription p WHERE p.user.role = :role AND p.user.emailVerified = true AND p.user.id <> :excludeUserId")
    List<PushSubscription> findVerifiedByUserRoleExcluding(@Param("role") Role role, @Param("excludeUserId") Long excludeUserId);
}
