package com.freefire.tournament.repository;

import com.freefire.tournament.entity.MatchParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MatchParticipantRepository extends JpaRepository<MatchParticipant, Long> {
    interface MatchCountView {
        Long getMatchId();
        long getCnt();
    }

    @Query("SELECT p.match.id AS matchId, COUNT(p) AS cnt FROM MatchParticipant p WHERE p.match.id IN :matchIds GROUP BY p.match.id")
    List<MatchCountView> countByMatchIds(@Param("matchIds") Collection<Long> matchIds);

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

    @Query("""
            SELECT COUNT(DISTINCT p.match.id) FROM MatchParticipant p
            WHERE p.user.id = :userId
              AND p.match.entryFee > 0
              AND p.match.active = false
              AND EXISTS (
                  SELECT 1 FROM ControllerReview cr
                  WHERE cr.matchId = p.match.id
                    AND cr.reviewedAt >= :start
                    AND cr.reviewedAt < :end
              )
            """)
    long countCompletedPaidMatchesBetween(@Param("userId") Long userId, @Param("start") Instant start, @Param("end") Instant end);

    @Query("""
            SELECT COUNT(DISTINCT p.match.id) FROM MatchParticipant p
            WHERE p.user.id = :userId
              AND p.joinedAt >= :start
              AND p.joinedAt < :end
              AND p.match.entryFee > 0
              AND p.match.active = true
            """)
    long countPendingPaidMatchesBetween(@Param("userId") Long userId, @Param("start") Instant start, @Param("end") Instant end);
}
