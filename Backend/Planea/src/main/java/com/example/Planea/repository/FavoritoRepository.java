package com.example.Planea.repository;

import com.example.Planea.model.Favorito;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FavoritoRepository extends JpaRepository<Favorito, Long> {
    List<Favorito> findByUsuarioId(Long usuarioId);
    boolean existsByUsuarioIdAndPlanId(Long usuarioId, Long planId);

    // Para borrar en cascada
    void deleteByPlanId(Long planId);
    void deleteByUsuarioId(Long usuarioId);
}
