package com.example.Planea.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "planes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Plan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nombre;

    // Lado dueño (N -> 1): muchos planes pertenecen a una categoría.
    // Crea la columna FK "categoria_id" en la tabla planes.
    @ManyToOne
    @JoinColumn(name = "categoria_id")
    private Categoria categoria;

    @Column(length = 500)
    private String descripcion;

    @Column(nullable = false, length = 200)
    private String lugar;

    private Double presupuesto;

    private String fecha;

    private String hora;

    private Integer cupos;

    @Column(nullable = false, length = 20)
    private String tipo;

    @Column(length = 50)
    private String grupoPrivado;

    @ManyToOne
    @JoinColumn(name = "creador_id")
    private Usuario creador;
}
