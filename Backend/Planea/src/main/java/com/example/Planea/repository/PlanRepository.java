package com.example.Planea.repository;

import com.example.Planea.model.Plan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PlanRepository extends JpaRepository<Plan, Long> {
    List<Plan> findByCreadorId(Long creadorId);
    boolean existsByCategoriaId(Long categoriaId);
}
