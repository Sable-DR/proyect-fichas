(() => {
    window.AdminStats = window.AdminStats || {};
    const { escaparHTML } = window.AdminUtils;

    const CENTRO_POR_DEFECTO = [20.6896, -88.2022]; // Valladolid, Yucatán
    const ETIQUETAS_CATEGORIAS = {
        REAL: 'Reales',
        FALSO: 'Falsos',
        CANALIZADO: 'Canalizados',
        PENDIENTE: 'Pendientes'
    };

    let mapaReportes = null;
    let capaMarcadores = null;
    let datosActualesMapa = [];
    let categoriasActivas = new Set(['REAL', 'FALSO', 'CANALIZADO', 'PENDIENTE']);
    let auxilioSeleccionado = 'TODOS';
    let controlesMapaInicializados = false;

    function inicializarControlesMapa() {
        if (controlesMapaInicializados) return;

        const selectAuxilio = document.getElementById('mapa-filtro-auxilio');
        const grupoChips = document.getElementById('mapa-chips-veracidad');

        selectAuxilio?.addEventListener('change', () => {
            auxilioSeleccionado = selectAuxilio.value;
            actualizar(datosActualesMapa, false);
        });

        grupoChips?.addEventListener('click', (e) => {
            const chip = e.target.closest('.mapa-chip');
            if (!chip) return;

            const cat = chip.dataset.categoria;
            if (categoriasActivas.has(cat)) {
                categoriasActivas.delete(cat);
                chip.classList.remove('active');
            } else {
                categoriasActivas.add(cat);
                chip.classList.add('active');
            }
            actualizar(datosActualesMapa, false);
        });

        controlesMapaInicializados = true;
    }

    function inicializarInstanciaMapa() {
        const contenedor = document.getElementById('mapa-reportes');
        if (!contenedor || typeof L === 'undefined') return;

        if (!mapaReportes) {
            mapaReportes = L.map('mapa-reportes', {
                preferCanvas: true
            }).setView(CENTRO_POR_DEFECTO, 13);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap'
            }).addTo(mapaReportes);

            capaMarcadores = L.layerGroup().addTo(mapaReportes);
        }

        // Recalcula dimensiones porque #card-reportes inicia con display: none
        setTimeout(() => {
            if (mapaReportes) mapaReportes.invalidateSize();
        }, 120);
    }

    function obtenerCategoriaYColor(ficha) {
        if (ficha.veracidad === 'Falsa') return { categoria: 'FALSO', color: '#ef4444' };
        if (ficha.estado === 'CANALIZADO' || ficha.veracidad === 'Canalizado') return { categoria: 'CANALIZADO', color: '#6366f1' };
        if (ficha.estado === 'PENDIENTE') return { categoria: 'PENDIENTE', color: '#f59e0b' };
        return { categoria: 'REAL', color: '#10b981' };
    }

    function actualizarSelectorAuxilios(datos) {
        const selectAux = document.getElementById('mapa-filtro-auxilio');
        if (!selectAux) return;

        const tiposUnicos = Array.from(new Set(
            datos.map(f => (f.tipo_auxilio || f.tipoAuxilio || f.titulo || 'Sin especificar').trim())
        )).sort((a, b) => a.localeCompare(b, 'es'));

        const valorPrevio = auxilioSeleccionado;
        selectAux.innerHTML = `<option value="TODOS">Todos los auxilios (${tiposUnicos.length})</option>` +
            tiposUnicos.map(t => `<option value="${escaparHTML(t)}">${escaparHTML(t)}</option>`).join('');

        if (valorPrevio !== 'TODOS' && tiposUnicos.includes(valorPrevio)) {
            selectAux.value = valorPrevio;
        } else {
            auxilioSeleccionado = 'TODOS';
            selectAux.value = 'TODOS';
        }
    }

    function actualizar(datos, refrescarSelector = false) {
        inicializarControlesMapa();
        inicializarInstanciaMapa();
        datosActualesMapa = datos || [];

        if (!mapaReportes || !capaMarcadores) return;

        if (refrescarSelector) {
            actualizarSelectorAuxilios(datosActualesMapa);
        }

        capaMarcadores.clearLayers();
        const coordenadasValidas = [];
        let totalConUbicacion = 0;

        datosActualesMapa.forEach(f => {
            const lat = parseFloat(f.latitud);
            const lng = parseFloat(f.longitud);

            if (Number.isNaN(lat) || Number.isNaN(lng) || (lat === 0 && lng === 0)) {
                return;
            }
            totalConUbicacion++;

            const { categoria, color } = obtenerCategoriaYColor(f);
            const tipoRaw = (f.tipo_auxilio || f.tipoAuxilio || f.titulo || 'Sin especificar').trim();

            if (!categoriasActivas.has(categoria)) return;
            if (auxilioSeleccionado !== 'TODOS' && tipoRaw !== auxilioSeleccionado) return;

            const marcador = L.circleMarker([lat, lng], {
                radius: 8,
                fillColor: color,
                color: '#ffffff',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.9
            });

            marcador.bindPopup(() => {
                const tipo = escaparHTML(tipoRaw);
                const direccion = escaparHTML(f.direccion || 'Sin dirección');
                const colonia = escaparHTML(f.colonia || 'Sin colonia');
                const unidad = escaparHTML(f.unidad || 'Sin unidad');
                const fecha = escaparHTML(f.fecha || '');
                const hora = escaparHTML(f.hora || '');
                const estado = escaparHTML(f.estado || 'PENDIENTE');

                return `
                    <div style="font-family: 'Segoe UI', sans-serif; font-size: 12px; line-height: 1.4; min-width: 190px; color: #1f2937;">
                        <strong style="font-size: 13px; color: #111827;">${tipo}</strong><br>
                        <span style="display:inline-block; margin: 3px 0; padding: 1px 6px; border-radius: 4px; background: ${color}; color: #fff; font-weight: 600; font-size: 10px;">
                            ${estado}
                        </span><br>
                        <strong>Fecha:</strong> ${fecha} ${hora}<br>
                        <strong>Lugar:</strong> ${direccion}, ${colonia}<br>
                        <strong>Unidad:</strong> ${unidad}
                    </div>
                `;
            });

            marcador.addTo(capaMarcadores);
            coordenadasValidas.push([lat, lng]);
        });

        const contadorEl = document.getElementById('mapa-rep-contador');
        if (contadorEl) {
            contadorEl.textContent = `Mostrando ${coordenadasValidas.length} de ${totalConUbicacion} puntos georreferenciados`;
        }

        if (coordenadasValidas.length > 0) {
            const limites = L.latLngBounds(coordenadasValidas);
            mapaReportes.fitBounds(limites, { padding: [35, 35], maxZoom: 16 });
        } else {
            mapaReportes.setView(CENTRO_POR_DEFECTO, 13);
        }
    }

    function obtenerInfoFiltroPDF() {
        const listaCatsActivas = Array.from(categoriasActivas)
            .map(c => ETIQUETAS_CATEGORIAS[c] || c)
            .join(', ') || 'Ninguna';

        return {
            filtroAuxilioTexto: auxilioSeleccionado === 'TODOS' ? 'Todos los auxilios' : auxilioSeleccionado,
            listaCatsActivas,
            contadorMapaTexto: document.getElementById('mapa-rep-contador')?.textContent || ''
        };
    }

    window.AdminStats.Mapa = {
        actualizar,
        obtenerInfoFiltroPDF
    };
})();