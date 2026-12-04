package com.example.Planea.repository;

import com.example.Planea.model.Inscripcion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface InscripcionRepository extends JpaRepository<Inscripcion, Long> {
    List<Inscripcion> findByUsuarioId(Long usuarioId);
    List<Inscripcion> findByPlanId(Long planId);

    // Inscripciones activas (no canceladas)
    boolean existsByUsuarioIdAndPlanIdAndEstadoNot(Long usuarioId, Long planId, String estado);
    long countByPlanIdAndEstadoNot(Long planId, String estado);

    // Para borrar en cascada
    void deleteByPlanId(Long planId);
    void deleteByUsuarioId(Long usuarioId);
}
