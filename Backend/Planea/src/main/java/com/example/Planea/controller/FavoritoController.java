package com.example.Planea.controller;

import com.example.Planea.model.Favorito;
import com.example.Planea.service.FavoritoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/favoritos")
public class FavoritoController {
    /*
    * Capa Controller: recibe las peticiones HTTP
    * y las delega al Service.
    * No lleva lógica de negocio, solo traduce
    * HTTP <--> Service
    * */

    private final FavoritoService favoritoService;

    public FavoritoController(FavoritoService favoritoService) {
        this.favoritoService = favoritoService;
    }

    //GET /api/favoritos
    @GetMapping
    public List<Favorito> listar(){
        return favoritoService.listar();
    }

    //GET /api/favoritos/{id}
    @GetMapping("/{id}")
    public Favorito buscarPorId(@PathVariable Long id){
        return favoritoService.buscarPorId(id);
    }

    //GET /api/favoritos/usuario/{usuarioId}
    @GetMapping("/usuario/{usuarioId}")
    public List<Favorito> listarPorUsuario(@PathVariable Long usuarioId){
        return favoritoService.listarPorUsuario(usuarioId);
    }

    //POST /api/favoritos
    @PostMapping
    public ResponseEntity<Favorito> crear(@RequestBody Favorito favorito) {
        return ResponseEntity.status(HttpStatus.CREATED).body(favoritoService.crear(favorito));
    }

    //DELETE /api/favoritos/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id){
        favoritoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
