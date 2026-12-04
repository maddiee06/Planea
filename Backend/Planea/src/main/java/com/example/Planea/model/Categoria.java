package com.example.Planea.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "categorias")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Categoria {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false, length = 100)
    private String nombre;

    @Column(length = 50)
    private String icono;

    @Column(length = 500)
    private String imagenUrl;

    // Lado inverso (1 -> N): una categoría tiene muchos planes.
    // "mappedBy" indica que la FK vive en Plan.categoria (no crea otra columna).
    @JsonIgnore
    @OneToMany(mappedBy = "categoria")
    private List<Plan> planes = new ArrayList<>();
}
