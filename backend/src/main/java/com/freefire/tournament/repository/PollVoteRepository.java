package com.freefire.tournament.repository;

import com.freefire.tournament.entity.PollVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PollVoteRepository extends JpaRepository<PollVote, Long> {
    Optional<PollVote> findByPollIdAndUserId(Long pollId, Long userId);

    long countByOptionId(Long optionId);

    @Query("SELECT pv.option.id FROM PollVote pv WHERE pv.poll.id = :pollId AND pv.user.id = :userId")
    Optional<Long> findVotedOptionIdByPollIdAndUserId(@Param("pollId") Long pollId, @Param("userId") Long userId);

    @Query("SELECT pv.option.id, COUNT(pv) FROM PollVote pv WHERE pv.poll.id IN :pollIds GROUP BY pv.option.id")
    List<Object[]> countVotesByOptionIds(@Param("pollIds") List<Long> pollIds);

    @Query("SELECT pv.poll.id, pv.option.id FROM PollVote pv WHERE pv.poll.id IN :pollIds AND pv.user.id = :userId")
    List<Object[]> findVotedOptionsForUser(@Param("pollIds") List<Long> pollIds, @Param("userId") Long userId);
}
