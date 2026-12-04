package com.example.Planea.exception;

// 409: la operación choca con datos que ya existen (correo repetido, plan lleno, etc.)
public class ConflictoException extends RuntimeException {
    public ConflictoException(String mensaje) {
        super(mensaje);
    }
}
