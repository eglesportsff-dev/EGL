package com.freefire.tournament.repository;

import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.WalletTransaction;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, Long> {
    List<WalletTransaction> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @Query("select coalesce(sum(w.amount), 0) from WalletTransaction w where w.type = :type")
    BigDecimal sumByType(TransactionType type);

    @Query("select coalesce(sum(w.amount), 0) from WalletTransaction w where w.user.id = :userId and w.type = :type")
    BigDecimal sumByUserIdAndType(@Param("userId") Long userId,
                                  @Param("type") TransactionType type);

    @Query("""
            select coalesce(sum(w.amount), 0) from WalletTransaction w
            where w.user.id = :userId
              and w.type = :type
              and w.createdAt >= :start
              and w.createdAt < :end
            """)
    BigDecimal sumByUserIdAndTypeBetween(@Param("userId") Long userId,
                                         @Param("type") TransactionType type,
                                         @Param("start") Instant start,
                                         @Param("end") Instant end);

    @Query("""
            select coalesce(sum(w.amount), 0) from WalletTransaction w
            where w.type = :type
              and w.createdAt >= :start
              and w.createdAt < :end
            """)
    BigDecimal sumByTypeBetween(@Param("type") TransactionType type,
                                @Param("start") Instant start,
                                @Param("end") Instant end);

    @Query("""
            select count(w) from WalletTransaction w
            where w.type = :type
              and w.createdAt >= :start
              and w.createdAt < :end
            """)
    long countByTypeBetween(@Param("type") TransactionType type,
                            @Param("start") Instant start,
                            @Param("end") Instant end);

    long countByTypeIn(Collection<TransactionType> types);

    void deleteByTypeIn(Collection<TransactionType> types);
}
