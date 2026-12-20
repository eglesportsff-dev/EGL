package com.freefire.tournament.repository;

import com.freefire.tournament.entity.Poll;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PollRepository extends JpaRepository<Poll, Long> {
    @Query("SELECT DISTINCT p FROM Poll p LEFT JOIN FETCH p.options JOIN FETCH p.createdBy WHERE p.active = true ORDER BY p.createdAt DESC")
    List<Poll> findByActiveTrueOrderByCreatedAtDesc();

    List<Poll> findAllByOrderByCreatedAtDesc();
}
