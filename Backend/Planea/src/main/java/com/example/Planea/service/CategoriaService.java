package com.example.Planea.service;

import com.example.Planea.exception.ConflictoException;
import com.example.Planea.exception.RecursoNoEncontradoException;
import com.example.Planea.exception.ReglaNegocioException;
import com.example.Planea.model.Categoria;
import com.example.Planea.repository.CategoriaRepository;
import com.example.Planea.repository.PlanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/*
* Capa Service: Aquí va la lógica de negocio.
* El Service usa el Repository; el Repository es
* quien habla con la BD.
* Aquí realizaremos las Operaciones CRUD
*/

@Service
public class CategoriaService {
    private final CategoriaRepository categoriaRepository;
    private final PlanRepository planRepository;

    // Inyección de dependencias por constructor
    public CategoriaService(CategoriaRepository categoriaRepository, PlanRepository planRepository) {
        this.categoriaRepository = categoriaRepository;
        this.planRepository = planRepository;
    }

    // CREATE: guardar una categoria nueva (nombre único)
    @Transactional
    public Categoria crear(Categoria categoria) {
        validar(categoria);
        if (categoriaRepository.findByNombre(categoria.getNombre().trim()).isPresent()) {
            throw new ConflictoException("Ya existe una categoría con ese nombre.");
        }
        categoria.setId(null);
        categoria.setNombre(categoria.getNombre().trim());
        return categoriaRepository.save(categoria);
    }

    // READ: Leer o listar todxs
    @Transactional(readOnly = true)
    public List<Categoria> listar() {
        return categoriaRepository.findAll();
    }

    // READ: Leer uno por su id
    @Transactional(readOnly = true)
    public Categoria buscarPorId(Long id) {
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la categoría con id: " + id));
    }

    // UPDATE: Modificar una categoria existente
    @Transactional
    public Categoria actualizar(Long id, Categoria datos) {
        Categoria categoria1 = buscarPorId(id);
        validar(datos);
        categoriaRepository.findByNombre(datos.getNombre().trim())
                .filter(otra -> !otra.getId().equals(id))
                .ifPresent(otra -> { throw new ConflictoException("Ya existe una categoría con ese nombre."); });
        categoria1.setNombre(datos.getNombre().trim());
        categoria1.setIcono(datos.getIcono());
        categoria1.setImagenUrl(datos.getImagenUrl());
        return categoriaRepository.save(categoria1);
    }

    // DELETE: eliminar por id (solo si ningún plan la usa)
    @Transactional
    public void eliminar(Long id) {
        Categoria categoria = buscarPorId(id);
        if (planRepository.existsByCategoriaId(id)) {
            throw new ConflictoException("No se puede eliminar: hay planes que usan esta categoría.");
        }
        categoriaRepository.delete(categoria);
    }

    private void validar(Categoria c) {
        String nombre = c.getNombre() == null ? "" : c.getNombre().trim();
        if (nombre.length() < 2 || nombre.length() > 100) {
            throw new ReglaNegocioException("El nombre de la categoría debe tener entre 2 y 100 caracteres.");
        }
    }
}
