# 📘 Batalla Naval — Documentación Funcional

> Qué hace la aplicación, pantalla por pantalla y regla por regla.
> Audiencia: producto, diseño, QA y cualquier persona no técnica.
> Para la arquitectura y el código, ver la [Documentación Técnica](DOCUMENTACION-TECNICA.md).

---

> **Estado del producto**: completo y jugable en sus dos modos. **Contra la máquina**, sin cuenta ni conexión. **Online**, con cuenta propia, contra otra persona por código de sala, con historial y ranking.

---

## 1. ¿Qué es Batalla Naval?

Es la versión web del juego de mesa clásico. Dos flotas escondidas en sendos tableros de 10 × 10; gana quien primero acierta a todas las casillas que ocupa la flota rival.

Hay **dos modos**:

| Modo | Necesita cuenta | Necesita conexión | Rival |
| --- | --- | --- | --- |
| **Contra la máquina** | No | No | IA de tres niveles |
| **Online** | Sí | Sí | Otra persona, por código de sala |

Principios de diseño:

- **Estética naval sobria**, para público general: tonos marinos, rejilla limpia, animaciones discretas. No es un juego infantil.
- **Se puede jugar sin conexión y sin cuenta.** La partida contra la máquina funciona entera en el navegador.
- **Sin castigos ni fricción**: repetir una casilla ya disparada no gasta el turno, solo avisa.
- **Nadie puede hacer trampa online.** El servidor guarda los dos tableros y nunca envía las posiciones de los barcos a flote; el navegador del rival, literalmente, no tiene ese dato.
- **Todo en español.**

---

## 2. Mapa de pantallas

```
                        ┌──────────────┐
                        │    MENÚ      │ ← pantalla de inicio
                        │  (dificultad │
                        │  + variantes)│
                        └──┬────────┬──┘
              "Zarpar"     │        │   "⚔ Jugar online"
                           ▼        ▼
              ┌──────────────┐   ┌──────────────────┐
              │  DESPLIEGUE  │   │  ENTRAR / CREAR  │ ← correo y contraseña
              └──────┬───────┘   │      CUENTA      │
                     │           └────────┬─────────┘
     "Listo para     │                    ▼
      el combate"    │           ┌──────────────────┐
                     ▼           │  SALA DE MANDO   │ ← crear o entrar con
              ┌──────────────┐   │ (+ historial y   │    código, historial
              │   COMBATE    │   │    ranking)      │    y ranking
              │  vs máquina  │   └────────┬─────────┘
              └──────┬───────┘            ▼
                     │           ┌──────────────────┐
                     │           │  SALA DE ESPERA  │ ← muestra el código
                     │           └────────┬─────────┘
                     │                    ▼
                     │           ┌──────────────────┐
                     │           │    DESPLIEGUE    │
                     │           │      online      │
                     │           └────────┬─────────┘
                     │                    ▼
                     │           ┌──────────────────┐
                     │           │     COMBATE      │
                     │           │      online      │
                     │           └────────┬─────────┘
                     ▼                    ▼
              ┌────────────────────────────────┐
              │        FIN DE PARTIDA          │ (diálogo sobre el tablero)
              └────────────────────────────────┘

    Aparte:  /como-jugar  ← las reglas, accesible desde el menú
```

El flujo **no cambia la dirección del navegador**: menú, despliegue y combate viven todos en `/`. Solo «Cómo se juega» tiene su propia página. Esto tiene una consecuencia visible para QA: **al recargar se vuelve al menú y se pierde la partida en curso**. Es intencionado — la partida vive en memoria y darle una URL propia solo daría la falsa impresión de que se puede recuperar.

---

## 3. Menú

La pantalla de inicio reúne el título, la dificultad, las variantes y el botón para empezar.

### 3.1 Dificultad

Se elige uno de tres niveles. La selección se mantiene entre partidas.

| Nivel | Descripción que ve el jugador | Comportamiento real |
| --- | --- | --- |
| **Grumete** | «Dispara al azar. Ideal para aprender.» | Elige una casilla no disparada al azar |
| **Oficial** | «Busca en damero y remata lo que hiere.» | Barre en damero; al tocar un barco lo persigue hasta hundirlo |
| **Almirante** | «Calcula dónde es más probable que estés. Sin piedad.» | Calcula en qué casillas caben más barcos y dispara allí |

Por defecto viene seleccionado **Oficial**.

Como referencia para QA, medido sobre 1000 partidas completas por nivel (el máximo posible son 100 disparos):

| Nivel | Disparos de media | Mejor partida | Peor |
| --- | --- | --- | --- |
| Grumete | 95,4 | 62 | 100 |
| Oficial | 52,3 | 23 | 100 |
| Almirante | 44,6 | 23 | 69 |

El Oficial puede llegar a los 100 disparos con mala suerte; el Almirante nunca pasó de 69.

### 3.2 Variantes

Tres interruptores, todos con efecto inmediato:

| Variante | Por defecto | Qué hace |
| --- | --- | --- |
| **Disparo extra al acertar** | Apagado | Quien acierta vuelve a disparar en lugar de ceder el turno |
| **Barcos separados** | Apagado | Los barcos no pueden tocarse, ni siquiera en diagonal |
| **Sonido** | Encendido | Cañones, salpicaduras y cornetas |

> ⚠️ **Comportamiento a tener en cuenta**: activar «Barcos separados» **borra el despliegue que ya tuvieras hecho**, porque una colocación válida con la regla suave puede ser ilegal con la estricta. Desactivarla no borra nada.

### 3.3 Cómo se juega

Enlace a `/como-jugar`, una página con las reglas explicadas en cuatro bloques (objetivo, desplegar, disparar, turnos) y la tabla de la flota.

---

## 4. Despliegue de la flota

Antes de combatir hay que colocar los cinco barcos.

### 4.1 La flota

| Barco | Casillas |
| --- | --- |
| Portaaviones | 5 |
| Acorazado | 4 |
| Crucero | 3 |
| Submarino | 3 |
| Destructor | 2 |
| **Total** | **17** |

### 4.2 Colocación manual

1. Se selecciona un barco en el panel de la derecha (por defecto va marcado el primero sin colocar).
2. Al pasar el ratón por el tablero se ve **una vista previa**: **azul** si cabe, **roja** si no.
3. Un clic lo coloca. Automáticamente se selecciona el siguiente barco pendiente.
4. **`R`** o el botón **Girar** alterna entre horizontal y vertical.
5. La **✕** junto a un barco ya colocado lo retira y lo vuelve a seleccionar.

En móvil el texto de ayuda cambia a «Elige un barco y toca el mar para colocarlo».

### 4.3 Atajos

- **Flota al azar** — despliega los cinco barcos en posiciones legales de una vez.
- **Empezar de cero** — vacía el tablero.

### 4.4 Validaciones

| Situación | Qué pasa |
| --- | --- |
| El barco se saldría del tablero | Vista previa roja; el clic no hace nada y avisa «Ahí no cabe» |
| El barco solaparía con otro | Igual |
| Con «Barcos separados», tocaría otro barco | Igual |
| Faltan barcos por colocar | «Listo para el combate» está **deshabilitado** y se indica «Faltan N barcos» |

---

## 5. Combate

La pantalla muestra dos tableros y, a la derecha, el estado de ambas flotas y la bitácora.

### 5.1 Los dos tableros

| Tablero | Qué se ve |
| --- | --- |
| **Flota enemiga** (izquierda) | Solo lo descubierto: agua, impactos y barcos hundidos. **Nunca** los barcos a flote. Es donde se dispara |
| **Tu flota** (centro) | Tus barcos completos, más los disparos que ha hecho el enemigo |

### 5.2 Cómo se ve cada casilla

| Aspecto | Significado |
| --- | --- |
| Mar vacío | Sin explorar |
| Punto claro | Agua (disparo fallado) |
| ✕ naranja sobre fondo rojizo | Tocado |
| ✕ blanca sobre fondo rojo | Barco hundido |
| Gris acero | Barco propio intacto |

### 5.3 Turnos

1. En tu turno la cabecera dice **«Tu turno: elige dónde disparar»** y el tablero enemigo acepta clics.
2. Al disparar aparece el resultado y, salvo con la variante activa, el turno pasa al enemigo.
3. La cabecera cambia a **«El enemigo apunta…»** parpadeando y el tablero enemigo deja de aceptar clics.
4. La máquina responde tras una **pausa de 0,7 segundos** — deliberada, para que se pueda seguir lo que pasa.

### 5.4 Resultados de un disparo

| Resultado | Mensaje en bitácora |
| --- | --- |
| Fallo | `C4 — Agua` |
| Impacto | `C4 — ¡Tocado!` |
| Hundimiento | `C4 — ¡Crucero hundido!` |
| Casilla repetida | Aviso «Ya disparaste ahí. Elige otra casilla.» — **no gasta turno** |

> 📌 **Regla importante**: al tocar un barco **no se dice cuál es**. El tipo solo se revela al hundirlo, igual que en el juego de mesa. Esto vale para ambos bandos: la máquina tampoco sabe qué barco ha tocado.

### 5.5 Paneles laterales

- **Flota enemiga** — los cinco barcos; se tachan al hundirse. No muestra impactos parciales, porque esa información no se tiene.
- **Tu flota** — los cinco barcos **con el detalle de impactos** casilla a casilla.
- **Bitácora** — historial de todos los disparos, el más reciente arriba, con quién disparó.

### 5.6 Abandonar

El botón **Abandonar** vuelve al menú de inmediato, sin confirmación y sin registrar la partida.

---

## 6. Fin de partida

Al hundirse la última casilla de una flota aparece un diálogo sobre el tablero:

| | Victoria | Derrota |
| --- | --- | --- |
| Título | **¡Victoria!** (azul) | **Derrota** (rojo) |
| Texto | «Has hundido toda la flota enemiga.» | «Tu flota descansa en el fondo del mar.» |

Con tres cifras, siempre **del jugador**: disparos totales, aciertos y precisión (porcentaje entero).

Tres salidas:

| Botón | Qué hace |
| --- | --- |
| **Revancha** | Nueva partida **con tu mismo despliegue** y una flota enemiga nueva |
| **Despliega tu flota** | Vuelve al despliegue conservando tus barcos, para retocarlos |
| **Volver al puerto** | Vuelve al menú |

---

## 6-bis. El modo online

Se entra desde **⚔ Jugar online** en el menú.

### 6-bis.1 Cuenta

Hace falta una cuenta: **apodo, correo y contraseña**. El apodo es lo que ve el rival y no puede repetirse; la contraseña necesita al menos 8 caracteres.

La sesión dura **7 días** y se recuerda al volver, así que no hay que entrar cada vez. **Cerrar sesión** la borra del dispositivo.

> No hay recuperación de contraseña por correo. Si se olvida, no hay forma de recuperar la cuenta.

### 6-bis.2 Sala de mando

Es el punto de partida del online. Muestra:

- **Crear sala** — genera un código de **6 caracteres** (sin 0/O ni 1/I/L, para que se pueda dictar en voz alta) y deja la sala esperando.
- **Entrar con código** — para unirse a la sala de otra persona.
- **Tus últimas partidas** — las 20 más recientes: victoria o derrota, contra quién, disparos y precisión.
- **Ranking** — los 10 primeros por victorias, con su porcentaje. Es público.

Arriba se indica si hay conexión con el servidor.

### 6-bis.3 Sala de espera

Quien crea la sala ve el código en grande para compartirlo. En cuanto entra el rival, ambos pasan al despliegue.

### 6-bis.4 Despliegue online

Funciona igual que contra la máquina (colocación manual, `R` para girar, flota al azar). Dos diferencias:

- Al pulsar **Listo para el combate** la flota se envía al servidor y **ya no se puede cambiar**.
- Si el rival aún no ha terminado, se muestra «Esperando a que el rival despliegue su flota…».

El combate empieza cuando **ambos** están listos. Abre fuego quien creó la sala.

### 6-bis.5 Combate online

Igual que contra la máquina, con estas diferencias:

| | Contra la máquina | Online |
| --- | --- | --- |
| Espera del turno | Pausa fija de 0,7 s | Lo que tarde la otra persona |
| Cabecera en turno ajeno | «El enemigo apunta…» | «Turno de *Apodo*…» |
| Bitácora | «Tú» / «Enemigo» | «Tú» / el apodo del rival |
| Si el rival se desconecta | — | Aviso: «Tu rival ha perdido la conexión. La sala le espera.» |

**Abandonar** concede la victoria al rival y guarda la partida.

### 6-bis.6 Reconexión

Si se cae la conexión, el juego intenta reconectar solo y vuelve a la misma sala en el estado en que estaba. La sala espera al jugador desconectado sin cancelar la partida. Una sala sin nadie conectado se descarta a las **6 horas**.

### 6-bis.7 Fin de partida online

Diálogo con el resultado, el apodo del rival y tus tres cifras (disparos, aciertos, precisión). La partida queda guardada y aparece en el historial y en el ranking. La única salida es **Volver a la sala de mando**: no hay revancha automática, se crea una sala nueva.

---

## 7. Sonido

Todos los efectos se **generan en el momento** en el navegador; no se descarga ningún archivo de audio.

| Momento | Sonido |
| --- | --- |
| Pulsar un botón | Clic corto |
| Colocar un barco | Golpe metálico |
| Agua | Salpicadura |
| Tocado | Impacto grave |
| Hundido | Explosión larga y descendente |
| Victoria | Corneta ascendente |
| Derrota | Notas descendentes |

Se apaga desde el menú. Por limitación de los navegadores, el audio **no suena hasta la primera interacción** del usuario con la página.

---

## 8. Accesibilidad

- **Teclado**: las flechas recorren la rejilla sin tener que tabular por cien casillas; `Enter`/`Espacio` disparan o colocan; `R` gira el barco.
- **Lectores de pantalla**: cada casilla se anuncia con su coordenada naval y su estado — «C4, sin explorar», «C4, tocado», «C4, Portaaviones».
- **Anuncios en vivo**: los cambios de turno, la bitácora y los avisos se leen automáticamente.
- **Movimiento reducido**: quien lo tenga activado en su sistema no ve ninguna animación.
- **Responsive**: en móvil vertical el diseño pasa a una columna sin desbordamiento horizontal.

---

## 9. Reglas de negocio destacadas (resumen para QA)

| # | Regla |
| --- | --- |
| 1 | El tablero es 10 × 10, columnas A–J y filas 1–10 |
| 2 | La flota son 5 barcos y **17 casillas**; gana quien acierta las 17 del rival |
| 3 | Por defecto los barcos **pueden tocarse**; con «Barcos separados» no, ni en diagonal |
| 4 | Por defecto el turno **cambia siempre** tras disparar, se acierte o no |
| 5 | Disparar dos veces a la misma casilla **no gasta el turno** |
| 6 | Al tocar **no se revela qué barco es**; solo al hundirlo |
| 7 | El tablero enemigo **nunca** muestra barcos a flote, ni siquiera tocados parcialmente |
| 8 | La máquina **no puede hacer trampa**: solo conoce sus propios disparos y lo que ha hundido |
| 9 | Empieza siempre el jugador |
| 10 | Al recargar la página se pierde la partida contra la máquina y se vuelve al menú |
| 11 | Activar «Barcos separados» borra el despliegue en curso |
| 12 | Una partida contra la máquina no se registra en ningún sitio |

Y en el modo online:

| # | Regla |
| --- | --- |
| 13 | Hace falta cuenta; el apodo es único y la contraseña, mínimo 8 caracteres |
| 14 | El código de sala son 6 caracteres sin 0/O ni 1/I/L |
| 15 | Una sala admite exactamente **dos** jugadores; un tercero es rechazado |
| 16 | Abre fuego quien creó la sala |
| 17 | La flota enviada al servidor **ya no se puede cambiar** |
| 18 | El servidor revalida cada despliegue y cada disparo: un cliente manipulado no puede colocar barcos ilegales, disparar fuera de turno ni repetir casilla |
| 19 | Abandonar da la victoria al rival y **sí** guarda la partida |
| 20 | Si el rival se desconecta, la sala le espera; la partida no se cancela |
| 21 | Una sala sin nadie conectado se descarta a las 6 horas |
| 22 | La sesión dura 7 días |
| 23 | El ranking es público; el historial solo lo ve su dueño |

---

## 10. Límites conocidos

| Función | Estado |
| --- | --- |
| Emparejamiento con desconocidos | ❌ No existe: solo salas privadas por código |
| Recuperación de contraseña por correo | ❌ No existe: si se olvida, la cuenta se pierde |
| Revancha directa online | ❌ Hay que crear una sala nueva |
| Guardar la partida contra la máquina al recargar | ❌ No planificado |
| Espectadores en una sala | ❌ No planificado |
| Idiomas además del español | ❌ No planificado (los textos ya están centralizados para permitirlo) |
