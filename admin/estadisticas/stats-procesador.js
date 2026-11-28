(() => {
    window.AdminStats = window.AdminStats || {};
    const {
        obtenerMesActualISO,
        obtenerFechaFichaISO,
        obtenerFranjaHoraria
    } = window.AdminStats.Utils;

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

            // 1. Tipo de Auxilio (ESTE SE QUEDA IGUAL)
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

            // 2. Colonia  <-- REEMPLAZA DESDE AQUÍ
            if (!esCanalizada) {
                const col = (f.colonia || 'Sin colonia').trim();
                if (!mapColonias.has(col)) {
                    mapColonias.set(col, { nombre: col, total: 0, reales: 0, falsos: 0 });
                }
                const itemCol = mapColonias.get(col);
                itemCol.total++;
                if (esReal) itemCol.reales++;
                if (esFalsa) itemCol.falsos++;
            }

            // 3. Unidad   <-- HASTA AQUÍ
            const uniRaw = (f.unidad || '').trim();
            if (!esCanalizada && uniRaw && uniRaw.toUpperCase() !== 'CANALIZADO') {
                if (!mapUnidades.has(uniRaw)) {
                    mapUnidades.set(uniRaw, { nombre: uniRaw, total: 0, reales: 0, falsos: 0 });
                }
                const itemUni = mapUnidades.get(uniRaw);
                itemUni.total++;
                if (esReal) itemUni.reales++;
                if (esFalsa) itemUni.falsos++;
            }

            // 4. Medio (ESTE Y LOS SIGUIENTES SE QUEDAN IGUAL)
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

        const listaAuxilios = Array.from(mapAuxilios.values()).sort((a, b) => b.total - a.total);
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
                listaAuxilios,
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