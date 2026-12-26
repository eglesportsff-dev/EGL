package com.freefire.tournament.repository;

import com.freefire.tournament.entity.TeamInvite;
import com.freefire.tournament.repository.MatchParticipantRepository.MatchCountView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TeamInviteRepository extends JpaRepository<TeamInvite, Long> {
    @Query("SELECT i.match.id AS matchId, COUNT(i) AS cnt FROM TeamInvite i WHERE i.match.id IN :matchIds AND i.accepted = false AND i.rejected = false GROUP BY i.match.id")
    List<MatchCountView> countPendingByMatchIds(@Param("matchIds") Collection<Long> matchIds);
    Optional<TeamInvite> findByMatchIdAndInviteeIdAndAcceptedFalse(Long matchId, Long inviteeId);
    Optional<TeamInvite> findByMatchIdAndInviteeIdAndAcceptedFalseAndRejectedFalse(Long matchId, Long inviteeId);
    Optional<TeamInvite> findTopByMatchIdAndInviteeIdAndAcceptedFalseAndRejectedFalseOrderByCreatedAtDesc(Long matchId, Long inviteeId);
    Optional<TeamInvite> findByMatchIdAndInviteeId(Long matchId, Long inviteeId);
    long countByMatchIdAndAcceptedFalse(Long matchId);
    long countByMatchIdAndAcceptedFalseAndRejectedFalse(Long matchId);
    long countByMatchIdAndTeamIdAndAcceptedFalse(Long matchId, Long teamId);
    long countByMatchIdAndTeamIdAndAcceptedFalseAndRejectedFalse(Long matchId, Long teamId);
    long countByMatchIdAndTeamIdAndAcceptedTrue(Long matchId, Long teamId);
    List<TeamInvite> findByMatchIdAndTeamId(Long matchId, Long teamId);
    void deleteByMatchId(Long matchId);
}
