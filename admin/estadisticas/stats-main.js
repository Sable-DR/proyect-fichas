(() => {
    const { escaparHTML, mostrarToast } = window.AdminUtils;
    const { obtenerMesActualISO, calcularPorcentaje, filaVacia } = window.AdminStats.Utils;
    const { calcularResumen } = window.AdminStats.Procesador;
    const MapaStats = window.AdminStats.Mapa;
    const ExportarStats = window.AdminStats.Exportar;

    let todasLasFichas = [];
    let resumenActual = null;
    let eventosInicializados = false;

    function inicializarControlesReporte() {
        if (eventosInicializados) return;

        const selectModo = document.getElementById('reporte-modo-filtro');
        const grupoMes = document.getElementById('grupo-filtro-mes');
        const grupoRango = document.getElementById('grupo-filtro-rango');
        const inputMes = document.getElementById('reporte-mes');
        const inputInicio = document.getElementById('reporte-fecha-inicio');
        const inputFin = document.getElementById('reporte-fecha-fin');
        const btnExportarCSV = document.getElementById('btn-exportar-estadisticas');
        const btnExportarPDF = document.getElementById('btn-exportar-pdf');

        if (inputMes && !inputMes.value) {
            inputMes.value = obtenerMesActualISO();
        }

        const selectModoAuxilios = document.getElementById('reporte-modo-auxilios');
        selectModoAuxilios?.addEventListener('change', () => {
            if (resumenActual) {
                renderizarTablas(resumenActual);
            }
        });

        selectModo?.addEventListener('change', () => {
            const modo = selectModo.value;
            if (grupoMes) grupoMes.style.display = modo === 'mes' ? 'flex' : 'none';
            if (grupoRango) grupoRango.style.display = modo === 'rango' ? 'flex' : 'none';
            procesarYRenderizar();
        });

        inputMes?.addEventListener('change', procesarYRenderizar);
        inputInicio?.addEventListener('change', procesarYRenderizar);
        inputFin?.addEventListener('change', procesarYRenderizar);
        btnExportarCSV?.addEventListener('click', () => ExportarStats.exportarCSV(resumenActual));
        btnExportarPDF?.addEventListener('click', () => ExportarStats.exportarPDF(resumenActual));

        eventosInicializados = true;
    }

    function obtenerCriterioFiltro() {
        return {
            modo: document.getElementById('reporte-modo-filtro')?.value || 'mes',
            mes: document.getElementById('reporte-mes')?.value || obtenerMesActualISO(),
            inicio: document.getElementById('reporte-fecha-inicio')?.value || '',
            fin: document.getElementById('reporte-fecha-fin')?.value || ''
        };
    }

    function renderizarKPIs(r) {
        document.getElementById('kpi-rep-total').textContent = r.total;
        document.getElementById('kpi-rep-reales').textContent = r.reales;
        document.getElementById('kpi-rep-reales-pct').textContent = calcularPorcentaje(r.reales, r.total);
        document.getElementById('kpi-rep-falsos').textContent = r.falsos;
        document.getElementById('kpi-rep-falsos-pct').textContent = calcularPorcentaje(r.falsos, r.total);
        document.getElementById('kpi-rep-canalizados').textContent = r.canalizados;
        document.getElementById('kpi-rep-canalizados-pct').textContent = calcularPorcentaje(r.canalizados, r.total);
        document.getElementById('kpi-rep-pendientes').textContent = r.pendientes;
        document.getElementById('kpi-rep-pendientes-pct').textContent = calcularPorcentaje(r.pendientes, r.total);
    }

    function renderizarTablas(r) {
        const total = r.total;

        const modoAuxilios = document.getElementById('reporte-modo-auxilios')?.value || 'agrupado';
        const listaAuxMostrar = modoAuxilios === 'individual'
            ? (r.listaAuxiliosIndividuales || [])
            : (r.listaAuxiliosAgrupados || []);
        r.listaAuxilios = listaAuxMostrar;
        r.modoAuxilios = modoAuxilios;

        const thAuxNombre = document.getElementById('th-rep-auxilio-nombre');
        if (thAuxNombre) {
            thAuxNombre.textContent = modoAuxilios === 'individual'
                ? 'Tipo de Auxilio (Individual)'
                : 'Categoría de Auxilio';
        }

        const tbodyAux = document.getElementById('tbody-rep-auxilios');
        const tfootAux = document.getElementById('tfoot-rep-auxilios');
        tbodyAux.innerHTML = listaAuxMostrar.length
            ? listaAuxMostrar.map(item => `
                <tr>
                    <td><strong>${escaparHTML(item.nombre)}</strong></td>
                    <td><strong>${item.total}</strong></td>
                    <td style="color: #10b981; font-weight: 600;">${item.reales}</td>
                    <td style="color: #ef4444; font-weight: 600;">${item.falsos}</td>
                    <td>${item.canalizados}</td>
                    <td>${item.pendientes}</td>
                    <td>${calcularPorcentaje(item.total, total)}</td>
                </tr>`).join('')
            : filaVacia(7);

        if (tfootAux) {
            if (modoAuxilios === 'agrupado' && listaAuxMostrar.length > 0) {
                const sumAux = listaAuxMostrar.reduce((acc, i) => ({
                    total: acc.total + i.total,
                    reales: acc.reales + i.reales,
                    falsos: acc.falsos + i.falsos,
                    canalizados: acc.canalizados + i.canalizados,
                    pendientes: acc.pendientes + i.pendientes
                }), { total: 0, reales: 0, falsos: 0, canalizados: 0, pendientes: 0 });

                tfootAux.innerHTML = `
                    <tr style="background: rgba(59, 130, 246, 0.08); border-top: 2px solid var(--border-input);">
                        <td><strong>TOTAL GENERAL</strong></td>
                        <td><strong>${sumAux.total}</strong></td>
                        <td style="color: #10b981; font-weight: 700;">${sumAux.reales}</td>
                        <td style="color: #ef4444; font-weight: 700;">${sumAux.falsos}</td>
                        <td><strong>${sumAux.canalizados}</strong></td>
                        <td><strong>${sumAux.pendientes}</strong></td>
                        <td><strong>${calcularPorcentaje(sumAux.total, total)}</strong></td>
                    </tr>`;
            } else {
                tfootAux.innerHTML = '';
            }
        }

        const tbodyMed = document.getElementById('tbody-rep-medios');
        const tfootMed = document.getElementById('tfoot-rep-medios');
        tbodyMed.innerHTML = r.listaMedios.length
            ? r.listaMedios.map(item => `
                <tr>
                    <td><strong>${escaparHTML(item.nombre)}</strong></td>
                    <td><strong>${item.total}</strong></td>
                    <td>${calcularPorcentaje(item.total, total)}</td>
                </tr>`).join('')
            : filaVacia(3);

        if (tfootMed) {
            if (r.listaMedios.length > 0) {
                const sumMed = r.listaMedios.reduce((acc, i) => acc + i.total, 0);
                tfootMed.innerHTML = `
                    <tr style="background: rgba(59, 130, 246, 0.08); border-top: 2px solid var(--border-input);">
                        <td><strong>TOTAL GENERAL</strong></td>
                        <td><strong>${sumMed}</strong></td>
                        <td><strong>${calcularPorcentaje(sumMed, total)}</strong></td>
                    </tr>`;
            } else {
                tfootMed.innerHTML = '';
            }
        }

        const tbodyCol = document.getElementById('tbody-rep-colonias');
        tbodyCol.innerHTML = r.listaColonias.length
            ? r.listaColonias.map(item => {
                const pctNum = total ? ((item.total / total) * 100).toFixed(1) : 0;
                return `
                <tr>
                    <td><strong>${escaparHTML(item.nombre)}</strong></td>
                    <td><strong>${item.total}</strong></td>
                    <td>${item.reales}</td>
                    <td>${item.falsos}</td>
                    <td>
                        <div class="barra-mini-wrap">
                            <div class="barra-mini-bg"><div class="barra-mini-fill" style="width: ${pctNum}%;"></div></div>
                            <span style="font-size: 0.82rem; min-width: 42px;">${pctNum}%</span>
                        </div>
                    </td>
                </tr>`;
            }).join('')
            : filaVacia(5);

        const tbodyUni = document.getElementById('tbody-rep-unidades');
        tbodyUni.innerHTML = r.listaUnidades.length
            ? r.listaUnidades.map(item => `
                <tr>
                    <td><strong>${escaparHTML(item.nombre)}</strong></td>
                    <td><strong>${item.total}</strong></td>
                    <td style="color: #10b981; font-weight: 600;">${item.reales}</td>
                    <td style="color: #ef4444;">${item.falsos}</td>
                    <td>${calcularPorcentaje(item.reales, item.total)}</td>
                </tr>`).join('')
            : filaVacia(5);

        const tbodyHor = document.getElementById('tbody-rep-horarios');
        tbodyHor.innerHTML = total > 0
            ? r.listaHorarios.map(item => `
                <tr>
                    <td><strong>${escaparHTML(item.nombre)}</strong></td>
                    <td><strong>${item.total}</strong></td>
                    <td>${calcularPorcentaje(item.total, total)}</td>
                </tr>`).join('')
            : filaVacia(3);

        const tbodyCap = document.getElementById('tbody-rep-capturistas');
        tbodyCap.innerHTML = r.listaCapturistas.length
            ? r.listaCapturistas.map(item => `
                <tr>
                    <td><strong>${escaparHTML(item.nombre)}</strong></td>
                    <td><strong>${item.total}</strong></td>
                    <td style="color: #10b981; font-weight: 600;">${item.cerradas}</td>
                    <td style="color: #f59e0b; font-weight: 600;">${item.pendientes}</td>
                    <td>${calcularPorcentaje(item.cerradas, item.total)}</td>
                </tr>`).join('')
            : filaVacia(5);
    }

    function procesarYRenderizar() {
        const criterio = obtenerCriterioFiltro();
        const { subtitulo, datos, resumen } = calcularResumen(todasLasFichas, criterio);
        resumenActual = resumen;

        const subtituloEl = document.getElementById('reporte-subtitulo-periodo');
        if (subtituloEl) subtituloEl.textContent = subtitulo;

        renderizarKPIs(resumen);
        renderizarTablas(resumen);
        MapaStats.actualizar(datos, true);
    }

    async function cargarEstadisticas() {
        inicializarControlesReporte();

        const userId = localStorage.getItem('userId');
        const respuesta = await window.api.obtenerFichas(userId);

        if (respuesta.success) {
            todasLasFichas = respuesta.data || [];
            procesarYRenderizar();
        } else {
            mostrarToast('Error al cargar fichas para estadísticas: ' + respuesta.message, 'error');
        }
    }

    window.AdminEstadisticas = {
        cargarEstadisticas
    };
})();