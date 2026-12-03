(() => {
    window.AdminStats = window.AdminStats || {};
    const { escaparHTML, mostrarToast } = window.AdminUtils;
    const { calcularPorcentaje, escCSV } = window.AdminStats.Utils;

    function sumarAuxilios(lista) {
        return (lista || []).reduce((acc, i) => ({
            total: acc.total + i.total,
            reales: acc.reales + i.reales,
            falsos: acc.falsos + i.falsos,
            canalizados: acc.canalizados + i.canalizados,
            pendientes: acc.pendientes + i.pendientes
        }), { total: 0, reales: 0, falsos: 0, canalizados: 0, pendientes: 0 });
    }

    async function exportarCSV(resumen) {
        if (!resumen || resumen.total === 0) {
            mostrarToast('No hay datos estadísticos en este periodo para exportar.', 'warning');
            return;
        }

        const r = resumen;
        const esIndividual = r.modoAuxilios === 'individual';
        const tituloAuxiliosCSV = esIndividual
            ? '3. INCIDENCIA POR TIPO DE AUXILIO (INDIVIDUAL)'
            : '3. INCIDENCIA POR CATEGORÍA DE AUXILIO (AGRUPADO)';
        const colAuxilioCSV = esIndividual ? 'Tipo de Auxilio' : 'Categoría de Auxilio';

        const lineas = [];

        lineas.push(['REPORTE ESTADÍSTICO DE ACTIVIDAD', r.etiqueta].map(escCSV).join(','));
        lineas.push('');

        lineas.push(['1. INDICADORES GENERALES', 'Cantidad', 'Porcentaje'].map(escCSV).join(','));
        lineas.push(['Total de Fichas', r.total, '100%'].map(escCSV).join(','));
        lineas.push(['Reportes Reales', r.reales, calcularPorcentaje(r.reales, r.total)].map(escCSV).join(','));
        lineas.push(['Reportes Falsos', r.falsos, calcularPorcentaje(r.falsos, r.total)].map(escCSV).join(','));
        lineas.push(['Canalizados', r.canalizados, calcularPorcentaje(r.canalizados, r.total)].map(escCSV).join(','));
        lineas.push(['Pendientes', r.pendientes, calcularPorcentaje(r.pendientes, r.total)].map(escCSV).join(','));
        lineas.push('');

        lineas.push(['2. INCIDENCIA POR COLONIA / SECTOR', 'Total', 'Reales', 'Falsos', '% del Total'].map(escCSV).join(','));
        r.listaColonias.forEach(i => {
            lineas.push([i.nombre, i.total, i.reales, i.falsos, calcularPorcentaje(i.total, r.total)].map(escCSV).join(','));
        });
        lineas.push('');

        lineas.push([tituloAuxiliosCSV, ''].map(escCSV).join(','));
        lineas.push([colAuxilioCSV, 'Total', 'Reales', 'Falsos', 'Canalizados', 'Pendientes', '% del Total'].map(escCSV).join(','));
        r.listaAuxilios.forEach(i => {
            lineas.push([i.nombre, i.total, i.reales, i.falsos, i.canalizados, i.pendientes, calcularPorcentaje(i.total, r.total)].map(escCSV).join(','));
        });
        if (!esIndividual && r.listaAuxilios.length > 0) {
            const sumAuxCSV = sumarAuxilios(r.listaAuxilios);
            lineas.push(['TOTAL GENERAL', sumAuxCSV.total, sumAuxCSV.reales, sumAuxCSV.falsos, sumAuxCSV.canalizados, sumAuxCSV.pendientes, calcularPorcentaje(sumAuxCSV.total, r.total)].map(escCSV).join(','));
        }
        lineas.push('');

        lineas.push(['4. CANALES DE ENTRADA (MEDIO)', 'Total', '% del Total'].map(escCSV).join(','));
        r.listaMedios.forEach(i => {
            lineas.push([i.nombre, i.total, calcularPorcentaje(i.total, r.total)].map(escCSV).join(','));
        });
        if (r.listaMedios.length > 0) {
            const sumMedCSV = r.listaMedios.reduce((acc, i) => acc + i.total, 0);
            lineas.push(['TOTAL GENERAL', sumMedCSV, calcularPorcentaje(sumMedCSV, r.total)].map(escCSV).join(','));
        }
        lineas.push('');

        lineas.push(['5. PRODUCTIVIDAD POR UNIDAD', 'Total Servicios', 'Efectivos (Reales)', 'Falsos', '% Efectividad'].map(escCSV).join(','));
        r.listaUnidades.forEach(i => {
            lineas.push([i.nombre, i.total, i.reales, i.falsos, calcularPorcentaje(i.reales, i.total)].map(escCSV).join(','));
        });
        lineas.push('');

        lineas.push(['6. DESEMPEÑO POR CAPTURISTA', 'Fichas Levantadas', 'Cerradas', 'Pendientes', '% Cierre'].map(escCSV).join(','));
        r.listaCapturistas.forEach(i => {
            lineas.push([i.nombre, i.total, i.cerradas, i.pendientes, calcularPorcentaje(i.cerradas, r.total)].map(escCSV).join(','));
        });
        lineas.push('');

        lineas.push(['7. DEMANDA POR FRANJA HORARIA', 'Total', '% del Total'].map(escCSV).join(','));
        r.listaHorarios.forEach(i => {
            lineas.push([i.nombre, i.total, calcularPorcentaje(i.total, r.total)].map(escCSV).join(','));
        });

        const contenidoCSV = '\uFEFF' + lineas.join('\r\n');
        const res = await window.api.exportarCSV(contenidoCSV, `estadisticas_actividad_${r.etiqueta}.csv`);

        if (res.canceled) return;

        if (res.success) {
            mostrarToast('Resumen estadístico exportado correctamente.');
        } else {
            mostrarToast('Error al exportar: ' + res.message, 'error');
        }
    }

    function generarHTMLReportePDF(r, infoMapa) {
        const subtitulo = r.subtitulo || r.etiqueta;
        const { filtroAuxilioTexto, listaCatsActivas, contadorMapaTexto } = infoMapa;
        const generador = localStorage.getItem('userFullName') || localStorage.getItem('userName') || 'Administrador';
        const fechaEmision = new Date().toLocaleString('es-MX', {
            dateStyle: 'long',
            timeStyle: 'short'
        });

        const esIndividual = r.modoAuxilios === 'individual';
        const tituloSeccionAuxilios = esIndividual
            ? '2. Incidencia por Tipo de Auxilio (Desglose Individual)'
            : '2. Incidencia por Tipo de Auxilio (Agrupado por Categoría)';
        const thNombreAuxilio = esIndividual ? 'Tipo de Auxilio' : 'Categoría de Auxilio';

        const sumAuxPDF = sumarAuxilios(r.listaAuxilios);
        const filaTotalAuxiliosPDF = (!esIndividual && r.listaAuxilios.length > 0)
            ? `<tr class="fila-total">
                <td><strong>TOTAL GENERAL</strong></td>
                <td class="num"><strong>${sumAuxPDF.total}</strong></td>
                <td class="num verde"><strong>${sumAuxPDF.reales}</strong></td>
                <td class="num rojo"><strong>${sumAuxPDF.falsos}</strong></td>
                <td class="num"><strong>${sumAuxPDF.canalizados}</strong></td>
                <td class="num"><strong>${sumAuxPDF.pendientes}</strong></td>
                <td class="num"><strong>${calcularPorcentaje(sumAuxPDF.total, r.total)}</strong></td>
               </tr>`
            : '';

        const sumMedPDF = (r.listaMedios || []).reduce((acc, i) => acc + i.total, 0);
        const filaTotalMediosPDF = (r.listaMedios && r.listaMedios.length > 0)
            ? `<tr class="fila-total">
                <td><strong>TOTAL GENERAL</strong></td>
                <td class="num"><strong>${sumMedPDF}</strong></td>
                <td class="num"><strong>${calcularPorcentaje(sumMedPDF, r.total)}</strong></td>
               </tr>`
            : '';

        const renderFilas = (items, colsFn, colspan) => {
            if (!items || items.length === 0) {
                return `<tr><td colspan="${colspan}" class="empty">Sin registros en este periodo.</td></tr>`;
            }
            return items.map(colsFn).join('');
        };

        return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Reporte Estadístico de Actividad - ${escaparHTML(r.etiqueta)}</title>
<style>
    @page { size: letter; margin: 12mm 14mm 18mm 14mm; }
    body {
        font-family: 'Segoe UI', Arial, sans-serif;
        color: #1f2937;
        background: #ffffff;
        margin: 0;
        padding: 0;
        font-size: 11px;
    }
    .doc-header {
        border-bottom: 2px solid #1e3a8a;
        padding-bottom: 10px;
        margin-bottom: 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 14px;
    }
    .doc-brand {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .doc-logo {
        height: 52px;
        width: auto;
        max-width: 90px;
        object-fit: contain;
    }
    .logo-sep {
        width: 1px;
        height: 40px;
        background: #cbd5e1;
    }
    .doc-header h1 {
        margin: 0 0 4px 0;
        font-size: 16.5px;
        color: #1e3a8a;
        text-transform: uppercase;
        letter-spacing: 0.4px;
    }
    .doc-header p {
        margin: 0;
        font-size: 12px;
        font-weight: 600;
        color: #374151;
    }
    .doc-meta {
        text-align: right;
        font-size: 10px;
        color: #6b7280;
        line-height: 1.4;
    }
    .kpis {
        display: flex;
        gap: 10px;
        margin-bottom: 18px;
        page-break-inside: avoid;
    }
    .kpi {
        flex: 1;
        border: 1px solid #d1d5db;
        border-top: 3px solid #2563eb;
        border-radius: 6px;
        padding: 8px 10px;
        background: #f9fafb;
    }
    .kpi.real { border-top-color: #10b981; }
    .kpi.falso { border-top-color: #ef4444; }
    .kpi.canalizado { border-top-color: #6366f1; }
    .kpi.pendiente { border-top-color: #f59e0b; }
    .kpi-t { font-size: 9px; text-transform: uppercase; color: #6b7280; font-weight: 700; }
    .kpi-v { font-size: 18px; font-weight: 800; color: #111827; margin: 2px 0; }
    .kpi-p { font-size: 10px; color: #4b5563; }

    .seccion {
        margin-bottom: 16px;
    }
    .seccion h2 {
        font-size: 12px;
        text-transform: uppercase;
        color: #1e3a8a;
        border-bottom: 1px solid #cbd5e1;
        padding-bottom: 4px;
        margin: 0 0 8px 0;
        page-break-after: avoid;
    }
    thead {
        display: table-header-group;
    }
    tr {
        page-break-inside: avoid;
    }
    table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10.5px;
    }
    th {
        background: #f1f5f9;
        color: #1e293b;
        text-align: left;
        padding: 6px 8px;
        border: 1px solid #cbd5e1;
        font-size: 9.5px;
        text-transform: uppercase;
    }
    td {
        padding: 5px 8px;
        border: 1px solid #e2e8f0;
    }
    tr:nth-child(even) td { background: #f8fafc; }
    tr.fila-total td {
        background: #e2e8f0 !important;
        border-top: 2px solid #94a3b8;
        color: #0f172a;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .verde { color: #059669; font-weight: 600; }
    .rojo { color: #dc2626; font-weight: 600; }
    .ambar { color: #d97706; font-weight: 600; }
    .empty { text-align: center; color: #6b7280; padding: 10px; }
    .grid-2 {
        display: flex;
        gap: 14px;
        margin-bottom: 16px;
        page-break-inside: avoid;
    }
    .grid-2 > .seccion {
        flex: 1;
        margin-bottom: 0;
    }
</style>
</head>
<body>
<div class="doc-header">
        <div class="doc-brand">
            <img src="{{LOGO_INSTITUCIONAL}}" alt="Logo Dependencia" class="doc-logo"
                 onerror="this.style.display='none';">
            <div class="logo-sep"></div>
            <img src="{{LOGO_MUNICIPIO}}" alt="Logo Municipio" class="doc-logo"
                 onerror="this.style.display='none'; this.previousElementSibling.style.display='none';">
            <div>
                <h1>Reporte Estadístico de Actividad</h1>
                <p>${escaparHTML(subtitulo)}</p>
            </div>
        </div>
        <div class="doc-meta">
            <div><strong>Emitido:</strong> ${escaparHTML(fechaEmision)}</div>
            <div><strong>Generado por:</strong> ${escaparHTML(generador)}</div>
        </div>
    </div>

    <div class="kpis">
        <div class="kpi">
            <div class="kpi-t">Total de Fichas</div>
            <div class="kpi-v">${r.total}</div>
            <div class="kpi-p">100.0%</div>
        </div>
        <div class="kpi real">
            <div class="kpi-t">Reportes Reales</div>
            <div class="kpi-v">${r.reales}</div>
            <div class="kpi-p">${calcularPorcentaje(r.reales, r.total)}</div>
        </div>
        <div class="kpi falso">
            <div class="kpi-t">Reportes Falsos</div>
            <div class="kpi-v">${r.falsos}</div>
            <div class="kpi-p">${calcularPorcentaje(r.falsos, r.total)}</div>
        </div>
        <div class="kpi canalizado">
            <div class="kpi-t">Canalizados</div>
            <div class="kpi-v">${r.canalizados}</div>
            <div class="kpi-p">${calcularPorcentaje(r.canalizados, r.total)}</div>
        </div>
        <div class="kpi pendiente">
            <div class="kpi-t">Pendientes</div>
            <div class="kpi-v">${r.pendientes}</div>
            <div class="kpi-p">${calcularPorcentaje(r.pendientes, r.total)}</div>
        </div>
    </div>

    <div class="seccion" style="page-break-inside: avoid;">
        <h2>Distribución Geográfica de Incidencias</h2>
        <div style="border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; text-align: center; background: #f8fafc;">
            <img src="{{IMAGEN_MAPA}}" alt="Mapa de incidencias" style="width: 100%; max-height: 250px; object-fit: cover; display: block;">
        </div>
        <div style="margin-top: 6px; font-size: 9.5px; color: #374151; line-height: 1.45; display: flex; justify-content: space-between; gap: 12px;">
            <div>
                <div><strong>Tipo de auxilio en mapa:</strong> ${escaparHTML(filtroAuxilioTexto)}</div>
                <div><strong>Categorías visibles:</strong> ${escaparHTML(listaCatsActivas)} (${escaparHTML(contadorMapaTexto)})</div>
            </div>
            <div style="text-align: right; white-space: nowrap;">
                ● Verde: Real &nbsp;|&nbsp; ● Rojo: Falso<br>
                ● Morado: Canalizado &nbsp;|&nbsp; ● Ámbar: Pendiente
            </div>
        </div>
    </div>

    <div class="seccion">
        <h2>1. Incidencia por Colonia / Sector</h2>
        <table>
            <thead>
                <tr>
                    <th>Colonia / Sector</th>
                    <th class="num">Total</th>
                    <th class="num">Reales</th>
                    <th class="num">Falsos</th>
                    <th class="num">Participación</th>
                </tr>
            </thead>
            <tbody>
                ${renderFilas(r.listaColonias, i => `
                    <tr>
                        <td><strong>${escaparHTML(i.nombre)}</strong></td>
                        <td class="num"><strong>${i.total}</strong></td>
                        <td class="num">${i.reales}</td>
                        <td class="num">${i.falsos}</td>
                        <td class="num">${calcularPorcentaje(i.total, r.total)}</td>
                    </tr>`, 5)}
            </tbody>
        </table>
    </div>

    <div class="seccion">
        <h2>${escaparHTML(tituloSeccionAuxilios)}</h2>
        <table>
            <thead>
                <tr>
                    <th>${escaparHTML(thNombreAuxilio)}</th>
                    <th class="num">Total</th>
                    <th class="num">Reales</th>
                    <th class="num">Falsos</th>
                    <th class="num">Canalizados</th>
                    <th class="num">Pendientes</th>
                    <th class="num">% Total</th>
                </tr>
            </thead>
            <tbody>
                ${renderFilas(r.listaAuxilios, i => `
                    <tr>
                        <td><strong>${escaparHTML(i.nombre)}</strong></td>
                        <td class="num"><strong>${i.total}</strong></td>
                        <td class="num verde">${i.reales}</td>
                        <td class="num rojo">${i.falsos}</td>
                        <td class="num">${i.canalizados}</td>
                        <td class="num">${i.pendientes}</td>
                        <td class="num">${calcularPorcentaje(i.total, r.total)}</td>
                    </tr>`, 7)}
                ${filaTotalAuxiliosPDF}
            </tbody>
        </table>
    </div>

    <div class="seccion">
        <h2>3. Canales de Entrada (Medio)</h2>
        <table>
            <thead>
                <tr>
                    <th>Medio de Reporte</th>
                    <th class="num">Total</th>
                    <th class="num">% Total</th>
                </tr>
            </thead>
            <tbody>
                ${renderFilas(r.listaMedios, i => `
                    <tr>
                        <td><strong>${escaparHTML(i.nombre)}</strong></td>
                        <td class="num"><strong>${i.total}</strong></td>
                        <td class="num">${calcularPorcentaje(i.total, r.total)}</td>
                    </tr>`, 3)}
                ${filaTotalMediosPDF}
            </tbody>
        </table>
    </div>

    <div class="grid-2">
        <div class="seccion">
            <h2>4. Productividad por Unidad</h2>
            <table>
                <thead>
                    <tr>
                        <th>Unidad</th>
                        <th class="num">Servicios</th>
                        <th class="num">Efectivos</th>
                        <th class="num">Falsos</th>
                        <th class="num">% Efectividad</th>
                    </tr>
                </thead>
                <tbody>
                    ${renderFilas(r.listaUnidades, i => `
                        <tr>
                            <td><strong>${escaparHTML(i.nombre)}</strong></td>
                            <td class="num"><strong>${i.total}</strong></td>
                            <td class="num verde">${i.reales}</td>
                            <td class="num rojo">${i.falsos}</td>
                            <td class="num">${calcularPorcentaje(i.reales, i.total)}</td>
                        </tr>`, 5)}
                </tbody>
            </table>
        </div>

        <div class="seccion">
            <h2>5. Desempeño por Capturista</h2>
            <table>
                <thead>
                    <tr>
                        <th>Capturista</th>
                        <th class="num">Fichas Levantadas</th>
                        <th class="num">Cerradas</th>
                        <th class="num">Pendientes</th>
                        <th class="num">% Cierre</th>
                    </tr>
                </thead>
                <tbody>
                    ${renderFilas(r.listaCapturistas, i => `
                        <tr>
                            <td><strong>${escaparHTML(i.nombre)}</strong></td>
                            <td class="num"><strong>${i.total}</strong></td>
                            <td class="num verde">${i.cerradas}</td>
                            <td class="num ambar">${i.pendientes}</td>
                            <td class="num">${calcularPorcentaje(i.cerradas, i.total)}</td>
                        </tr>`, 5)}
                </tbody>
            </table>
        </div>
    </div>

    <div class="seccion">
        <h2>6. Demanda por Franja Horaria</h2>
        <table>
            <thead>
                <tr>
                    <th>Franja Horaria</th>
                    <th class="num">Total</th>
                    <th class="num">% Total</th>
                </tr>
            </thead>
            <tbody>
                ${renderFilas(r.total > 0 ? r.listaHorarios : [], i => `
                    <tr>
                        <td><strong>${escaparHTML(i.nombre)}</strong></td>
                        <td class="num"><strong>${i.total}</strong></td>
                        <td class="num">${calcularPorcentaje(i.total, r.total)}</td>
                    </tr>`, 3)}
            </tbody>
        </table>
    </div>
</body>
</html>`;
    }

    async function exportarPDF(resumen) {
        if (!resumen || resumen.total === 0) {
            mostrarToast('No hay datos estadísticos en este periodo para exportar.', 'warning');
            return;
        }

        const mapaEl = document.getElementById('mapa-reportes');
        const zoomCtrl = mapaEl?.querySelector('.leaflet-control-zoom');
        let rectMapa = null;

        if (zoomCtrl) zoomCtrl.style.display = 'none';

        try {
            if (mapaEl) {
                mapaEl.scrollIntoView({ behavior: 'instant', block: 'center' });
                await new Promise(resolve => setTimeout(resolve, 150));
                const r = mapaEl.getBoundingClientRect();
                rectMapa = {
                    x: Math.round(r.left),
                    y: Math.round(r.top),
                    width: Math.round(r.width),
                    height: Math.round(r.height)
                };
            }

            const infoMapa = window.AdminStats.Mapa.obtenerInfoFiltroPDF();
            const htmlPDF = generarHTMLReportePDF(resumen, infoMapa);
            const res = await window.api.exportarPDF(
                htmlPDF,
                `estadisticas_actividad_${resumen.etiqueta}.pdf`,
                rectMapa
            );

            if (res.canceled) return;

            if (res.success) {
                mostrarToast('Reporte PDF con mapa guardado correctamente.');
            } else {
                mostrarToast('Error al generar PDF: ' + res.message, 'error');
            }
        } finally {
            if (zoomCtrl) zoomCtrl.style.display = '';
        }
    }

    window.AdminStats.Exportar = {
        exportarCSV,
        exportarPDF
    };
})();