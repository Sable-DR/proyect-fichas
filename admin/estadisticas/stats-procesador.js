(() => {
    window.AdminStats = window.AdminStats || {};
    const {
        obtenerMesActualISO,
        obtenerFechaFichaISO,
        obtenerFranjaHoraria
    } = window.AdminStats.Utils;

    // Diccionario oficial de categorías (claves normalizadas sin acentos y en minúsculas)
    const CATEGORIAS_AUXILIOS_DEF = [
        {
            categoria: 'Atención ciudadana',
            items: [
                'Activacion de alarma', 'Animal agresivo', 'Apoyo', 'Apoyo a agua potable',
                'Apoyo a cortejo funebre', 'Arbol caido', 'Banqueta en mal estado',
                'Cables caidos', 'Cables chispeando', 'Cierre de calle', 'Enjambre de abejas',
                'Fuga de agua', 'Fuga de gas', 'Incendio', 'Labor social', 'Mordedura de animal',
                'Musica en alto volumen', 'Persona en actitud evasiva', 'Persona extraviada',
                'Persona fallecida', 'Quema de basura', 'Ruido excesivo', 'Sin energia electrica',
                'Vehiculo abandonado', 'Vehiculo con reporte de robo recuperado',
                'Vehiculo en actitud evasiva', 'Vehiculo mal estacionado', 'Animal suelto',
                'Arbol a punto de caer', 'cables reventados', 'Extravio de pertenencias',
                'Motocicleta abandonada', 'Otros servicios', 'Ruidos extraños',
                'Menor deambulando', 'Atencion ciudadana', 'Quema de maleza',
                'Escombro en via publica', 'Incendio de maleza', 'Poste a punto de caer',
                'Trasformador en corto circuito', 'Calle inundada', 'Casa inundada',
                'Derrumbe', 'Extravio de placas', 'Ramas caidas', 'Manifestacion',
                'Calle en mal estado', 'Poste caido', 'Objeto recuperado',
                'Personas arriba de un techo', 'Motocicleta con reporte de robo recuperada',
                'bicicleta abandonada', 'Maltrato animal', 'persona exibicionista',
                'Reventando bombitas'
            ]
        },
        {
            categoria: 'Delitos contra el patrimonio',
            items: [
                'Abuso de confianza', 'Daños a propiedad ajena', 'Llamada de engaño',
                'Fraude', 'Allanamiento de morrada', 'Timacion', 'Allanamiento de morada'
            ]
        },
        {
            categoria: 'Delitos contra la integridad física',
            items: [
                'Agresion fisica', 'Maltrato de menores', 'Proteccion Emergente',
                'Verificacion de proteccion emergente', 'intento de suicidio',
                'Persona en situacion de abandono', 'Sustraccion de menor',
                'Violencia de genero', 'Secuestro'
            ]
        },
        {
            categoria: 'Delitos sexuales',
            items: [
                'Abuso sexual', 'Violacion', 'Intento de violacion'
            ]
        },
        {
            categoria: 'Faltas al orden público',
            items: [
                'Actos inmorales', 'Clandestino', 'Consumo de embriagantes en via publica',
                'Detonaciones', 'Ebrio escandalizando', 'Persona impertinente',
                'Persona tirada en la via publica', 'Personas escandalizando', 'Riña',
                'Vehiculo en exceso de velocidad', 'Mensajes de amenazas', 'Faltas a la moral'
            ]
        },
        {
            categoria: 'Hechos de tránsito terrestre / Conducir bajo el influjo del alcohol',
            items: [
                'Conductor ebrio', 'Derrapamiento con heridos', 'Derrapamiento sin heridos',
                'Hecho de transito', 'Salida de vehiculo de la carretera', 'Atropellamiento'
            ]
        },
        {
            categoria: 'Posesión de enervantes',
            items: [
                'Consumo de droga en via publica', 'Venta de droga'
            ]
        },
        {
            categoria: 'Robos e intentos de robo',
            items: [
                'Intento de robo', 'Robo', 'Robo a casa habitacion', 'Robo a transeunte',
                'Robo pasado', 'Robo a comercio', 'Robo bagatela', 'Robo con detenido',
                'Robo de motocicleta', 'Robo de pertenencias', 'Robo por descuido',
                'robo de vehiculo', 'robo de bicicleta'
            ]
        },
        {
            categoria: 'Verificación de personas y vehículos',
            items: [
                'Verificacion de persona', 'Verificacion de vehiculo'
            ]
        },
        {
            categoria: 'Auxilio paramédicos',
            items: [
                'Servicio de ambulancia', 'Valoracion por paramedico'
            ]
        },
        {
            categoria: 'Auxilios con Detenido',
            items: [
                'Detenido', 'Detenido en comisaria'
            ]
        }
    ];

    function normalizarTextoClave(texto) {
        return String(texto || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ');
    }

    const MAPA_AUXILIO_A_CATEGORIA = new Map();
    CATEGORIAS_AUXILIOS_DEF.forEach(grupo => {
        grupo.items.forEach(item => {
            MAPA_AUXILIO_A_CATEGORIA.set(normalizarTextoClave(item), grupo.categoria);
        });
    });

    function obtenerCategoriaAuxilio(nombreAuxilio) {
        const clave = normalizarTextoClave(nombreAuxilio);
        return MAPA_AUXILIO_A_CATEGORIA.get(clave) || 'Otros / No clasificados';
    }

    function filtrarFichasPorPeriodo(todasLasFichas, criterio) {
        const { modo = 'mes', mes, inicio, fin } = criterio;

        if (modo === 'mes') {
            const mesVal = mes || obtenerMesActualISO();
            return {
                etiqueta: mesVal,
                subtitulo: `Periodo consultado: Mes ${mesVal}`,
                datos: todasLasFichas.filter(f => obtenerFechaFichaISO(f).startsWith(mesVal))
            };
        }

        if (modo === 'rango') {
            const subtitulo = (inicio || fin)
                ? `Periodo consultado: ${inicio || 'Inicio'} al ${fin || 'Actualidad'}`
                : 'Periodo consultado: Rango completo';

            return {
                etiqueta: `${inicio || 'inicio'}_a_${fin || 'fin'}`,
                subtitulo,
                datos: todasLasFichas.filter(f => {
                    const fecha = obtenerFechaFichaISO(f);
                    if (!fecha) return false;
                    if (inicio && fecha < inicio) return false;
                    if (fin && fecha > fin) return false;
                    return true;
                })
            };
        }

        return {
            etiqueta: 'historial_completo',
            subtitulo: 'Periodo consultado: Todo el historial registrado',
            datos: [...todasLasFichas]
        };
    }

    function calcularResumen(todasLasFichas, criterio) {
        const { etiqueta, subtitulo, datos } = filtrarFichasPorPeriodo(todasLasFichas, criterio);
        const total = datos.length;

        let reales = 0;
        let falsos = 0;
        let canalizados = 0;
        let pendientes = 0;

        const mapAuxilios = new Map();
        const mapCategoriasAuxilios = new Map();
        CATEGORIAS_AUXILIOS_DEF.forEach(g => {
            mapCategoriasAuxilios.set(g.categoria, {
                nombre: g.categoria,
                total: 0,
                reales: 0,
                falsos: 0,
                canalizados: 0,
                pendientes: 0
            });
        });

        const mapColonias = new Map();
        const mapUnidades = new Map();
        const mapMedios = new Map();
        const mapCapturistas = new Map();
        const mapHorarios = new Map([
            ['Madrugada (00:00 - 05:59)', 0],
            ['Mañana (06:00 - 13:59)', 0],
            ['Tarde (14:00 - 21:59)', 0],
            ['Noche (22:00 - 23:59)', 0],
            ['Sin hora registrada', 0]
        ]);

        datos.forEach(f => {
            const esFalsa = f.veracidad === 'Falsa';
            const esReal = f.veracidad === 'Verdadera';
            const esCanalizada = f.estado === 'CANALIZADO' || f.veracidad === 'Canalizado';
            const esPendiente = f.estado === 'PENDIENTE';
            const esCerrada = f.estado === 'LISTO' || f.estado === 'CANALIZADO';

            if (esReal) reales++;
            if (esFalsa) falsos++;
            if (esCanalizada) canalizados++;
            if (esPendiente) pendientes++;

            // 1. Tipo de Auxilio (Individual y Agrupado por Categoría)
            const aux = (f.tipo_auxilio || f.tipoAuxilio || f.titulo || 'Sin especificar').trim();
            if (!mapAuxilios.has(aux)) {
                mapAuxilios.set(aux, { nombre: aux, total: 0, reales: 0, falsos: 0, canalizados: 0, pendientes: 0 });
            }
            const itemAux = mapAuxilios.get(aux);
            itemAux.total++;
            if (esReal) itemAux.reales++;
            if (esFalsa) itemAux.falsos++;
            if (esCanalizada) itemAux.canalizados++;
            if (esPendiente) itemAux.pendientes++;

            const catAux = obtenerCategoriaAuxilio(aux);
            if (!mapCategoriasAuxilios.has(catAux)) {
                mapCategoriasAuxilios.set(catAux, { nombre: catAux, total: 0, reales: 0, falsos: 0, canalizados: 0, pendientes: 0 });
            }
            const itemCat = mapCategoriasAuxilios.get(catAux);
            itemCat.total++;
            if (esReal) itemCat.reales++;
            if (esFalsa) itemCat.falsos++;
            if (esCanalizada) itemCat.canalizados++;
            if (esPendiente) itemCat.pendientes++;

            // 2. Colonia
            const col = (f.colonia || 'Sin colonia').trim();
            if (!mapColonias.has(col)) {
                mapColonias.set(col, { nombre: col, total: 0, reales: 0, falsos: 0 });
            }
            const itemCol = mapColonias.get(col);
            itemCol.total++;
            if (esReal) itemCol.reales++;
            if (esFalsa) itemCol.falsos++;

            // 3. Unidad
            const uniRaw = (f.unidad || '').trim();
            if (uniRaw && uniRaw.toUpperCase() !== 'CANALIZADO') {
                if (!mapUnidades.has(uniRaw)) {
                    mapUnidades.set(uniRaw, { nombre: uniRaw, total: 0, reales: 0, falsos: 0 });
                }
                const itemUni = mapUnidades.get(uniRaw);
                itemUni.total++;
                if (esReal) itemUni.reales++;
                if (esFalsa) itemUni.falsos++;
            }

            // 4. Medio
            const med = (f.medio || 'Sin especificar').trim();
            mapMedios.set(med, (mapMedios.get(med) || 0) + 1);

            // 5. Franja horaria
            const franja = obtenerFranjaHoraria(f.hora);
            mapHorarios.set(franja, (mapHorarios.get(franja) || 0) + 1);

            // 6. Capturista
            const cap = (f.capturista || 'Desconocido').trim();
            if (!mapCapturistas.has(cap)) {
                mapCapturistas.set(cap, { nombre: cap, total: 0, cerradas: 0, pendientes: 0 });
            }
            const itemCap = mapCapturistas.get(cap);
            itemCap.total++;
            if (esCerrada) itemCap.cerradas++;
            if (esPendiente) itemCap.pendientes++;
        });

        const listaAuxiliosIndividuales = Array.from(mapAuxilios.values()).sort((a, b) => b.total - a.total);
        const listaAuxiliosAgrupados = Array.from(mapCategoriasAuxilios.values())
            .filter(item => item.total > 0)
            .sort((a, b) => b.total - a.total);

        const listaColonias = Array.from(mapColonias.values()).sort((a, b) => b.total - a.total);
        const listaUnidades = Array.from(mapUnidades.values()).sort((a, b) => b.total - a.total);
        const listaMedios = Array.from(mapMedios.entries())
            .map(([nombre, count]) => ({ nombre, total: count }))
            .sort((a, b) => b.total - a.total);
        const listaHorarios = Array.from(mapHorarios.entries())
            .filter(([franja, count]) => franja !== 'Sin hora registrada' || count > 0)
            .map(([nombre, count]) => ({ nombre, total: count }));
        const listaCapturistas = Array.from(mapCapturistas.values()).sort((a, b) => b.total - a.total);

        return {
            etiqueta,
            subtitulo,
            datos,
            resumen: {
                etiqueta,
                subtitulo,
                total,
                reales,
                falsos,
                canalizados,
                pendientes,
                listaAuxilios: listaAuxiliosAgrupados,
                listaAuxiliosAgrupados,
                listaAuxiliosIndividuales,
                listaColonias,
                listaUnidades,
                listaMedios,
                listaHorarios,
                listaCapturistas
            }
        };
    }

    window.AdminStats.Procesador = {
        calcularResumen
    };
})();