package com.example.Planea.controller;

import com.example.Planea.model.Categoria;
import com.example.Planea.service.CategoriaService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {
    /*
    * Capa Controller: recibe las peticiones HTTP
    * y las delega al Service.
    * No lleva lógica de negocio, solo traduce
    * HTTP <--> Service
    * */

    private final CategoriaService categoriaService;

    public CategoriaController(CategoriaService categoriaService) {
        this.categoriaService = categoriaService;
    }

    //GET /api/categorias
    @GetMapping
    public List<Categoria> listar(){
        return categoriaService.listar();
    }

    //GET /api/categorias/{id}
    @GetMapping("/{id}")
    public Categoria buscarPorId(@PathVariable Long id){
        return categoriaService.buscarPorId(id);
    }

    //POST /api/categorias
    @PostMapping
    public ResponseEntity<Categoria> crear(@RequestBody Categoria categoria) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoriaService.crear(categoria));
    }

    //PUT /api/categorias/{id}
    @PutMapping("/{id}")
    public Categoria actualizar(@PathVariable Long id, @RequestBody Categoria categoria){
        return categoriaService.actualizar(id, categoria);
    }

    //DELETE /api/categorias/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id){
        categoriaService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
