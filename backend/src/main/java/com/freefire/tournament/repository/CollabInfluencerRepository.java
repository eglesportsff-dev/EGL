package com.freefire.tournament.repository;

import com.freefire.tournament.entity.CollabInfluencer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface CollabInfluencerRepository extends JpaRepository<CollabInfluencer, Long> {
    Optional<CollabInfluencer> findByReferralCodeIgnoreCase(String referralCode);
    Optional<CollabInfluencer> findByReferralCodeIgnoreCaseAndActiveTrue(String referralCode);
    boolean existsByReferralCodeIgnoreCase(String referralCode);
    Optional<CollabInfluencer> findByUserId(Long userId);

    @Query("SELECT c FROM CollabInfluencer c JOIN FETCH c.user ORDER BY c.createdAt DESC")
    List<CollabInfluencer> findAllWithUserOrderByCreatedAtDesc();
}
