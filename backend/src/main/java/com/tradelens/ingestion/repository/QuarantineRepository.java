package com.tradelens.ingestion.repository;

import com.tradelens.ingestion.entity.Quarantine;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuarantineRepository extends Repository<Quarantine, Long> {

    @Query("select quarantine from Quarantine quarantine "
            + "where quarantine.run.id in :runIds order by quarantine.run.id, quarantine.id")
    List<Quarantine> findByRunIds(@Param("runIds") List<Long> runIds);
}
