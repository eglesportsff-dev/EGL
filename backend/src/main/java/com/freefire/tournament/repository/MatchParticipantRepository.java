package com.freefire.tournament.repository;

import com.freefire.tournament.entity.MatchParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MatchParticipantRepository extends JpaRepository<MatchParticipant, Long> {
    boolean existsByMatchIdAndUserId(Long matchId, Long userId);
    Optional<MatchParticipant> findByMatchIdAndUserId(Long matchId, Long userId);
    List<MatchParticipant> findByMatchIdOrderByJoinedAtAsc(Long matchId);
    void deleteByMatchId(Long matchId);
    @Query("""
            select p from MatchParticipant p
            join fetch p.match m
            where p.user.id = :userId
              and m.active = true
            order by m.matchTime asc
            """)
    List<MatchParticipant> findUpcomingByUserId(@Param("userId") Long userId);
    long countByMatchId(Long matchId);
    boolean existsByUserId(Long userId);

    @Query("SELECT COUNT(p) > 0 FROM MatchParticipant p WHERE p.user.id = :userId AND p.match.active = false")
    boolean existsByUserIdAndMatchActiveFalse(@Param("userId") Long userId);
}
