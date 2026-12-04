package com.example.Planea.service;

import com.example.Planea.exception.ConflictoException;
import com.example.Planea.exception.RecursoNoEncontradoException;
import com.example.Planea.exception.ReglaNegocioException;
import com.example.Planea.model.Favorito;
import com.example.Planea.model.Plan;
import com.example.Planea.model.Usuario;
import com.example.Planea.repository.FavoritoRepository;
import com.example.Planea.repository.PlanRepository;
import com.example.Planea.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/*
* Capa Service: Aquí va la lógica de negocio.
* El Service usa el Repository; el Repository es
* quien habla con la BD.
* Aquí realizaremos las Operaciones CRUD
*/

@Service
public class FavoritoService {
    private final FavoritoRepository favoritoRepository;
    private final UsuarioRepository usuarioRepository;
    private final PlanRepository planRepository;
    private final SeguridadService seguridadService;

    // Inyección de dependencias por constructor
    public FavoritoService(FavoritoRepository favoritoRepository,
                           UsuarioRepository usuarioRepository,
                           PlanRepository planRepository,
                           SeguridadService seguridadService) {
        this.favoritoRepository = favoritoRepository;
        this.usuarioRepository = usuarioRepository;
        this.planRepository = planRepository;
        this.seguridadService = seguridadService;
    }

    // CREATE: guardar un favorito nuevo (sin duplicados). El dueño es SIEMPRE el usuario del token.
    @Transactional
    public Favorito crear(Favorito favorito) {
        if (favorito.getPlan() == null || favorito.getPlan().getId() == null) {
            throw new ReglaNegocioException("El favorito necesita un plan.");
        }
        Usuario usuario = seguridadService.usuarioActual();
        Plan plan = planRepository.findById(favorito.getPlan().getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el plan."));
        if (favoritoRepository.existsByUsuarioIdAndPlanId(usuario.getId(), plan.getId())) {
            throw new ConflictoException("Este plan ya está en tus favoritos.");
        }
        favorito.setId(null);
        favorito.setUsuario(usuario);
        favorito.setPlan(plan);
        favorito.setFechaAgregado(LocalDateTime.now());
        return favoritoRepository.save(favorito);
    }

    // READ: Leer o listar todxs
    @Transactional(readOnly = true)
    public List<Favorito> listar() {
        return favoritoRepository.findAll();
    }

    // READ: Leer uno por su id
    @Transactional(readOnly = true)
    public Favorito buscarPorId(Long id) {
        return favoritoRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el favorito con id: " + id));
    }

    // READ: Listar favoritos por id de usuario
    @Transactional(readOnly = true)
    public List<Favorito> listarPorUsuario(Long usuarioId) {
        seguridadService.verificarDuenoOAdmin(usuarioId, "Solo puedes ver tus propios favoritos.");
        return favoritoRepository.findByUsuarioId(usuarioId);
    }

    // DELETE: eliminar por id
    @Transactional
    public void eliminar(Long id) {
        Favorito favorito = buscarPorId(id);
        seguridadService.verificarDuenoOAdmin(favorito.getUsuario().getId(), "Solo puedes quitar tus propios favoritos.");
        favoritoRepository.delete(favorito);
    }
}
