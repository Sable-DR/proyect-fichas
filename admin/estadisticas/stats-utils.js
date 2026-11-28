(() => {
    window.AdminStats = window.AdminStats || {};

    function obtenerMesActualISO() {
        const hoy = new Date();
        const y = hoy.getFullYear();
        const m = String(hoy.getMonth() + 1).padStart(2, '0');
        return `${y}-${m}`;
    }

    function obtenerFechaFichaISO(ficha) {
        if (ficha.fecha && ficha.fecha.length >= 10) {
            return ficha.fecha.substring(0, 10);
        }
        if (ficha.fecha_creacion) {
            const d = new Date(ficha.fecha_creacion);
            if (!Number.isNaN(d.getTime())) {
                return d.toISOString().substring(0, 10);
            }
        }
        return '';
    }

    function calcularPorcentaje(parte, total) {
        if (!total) return '0.0%';
        return ((parte / total) * 100).toFixed(1) + '%';
    }

    function obtenerFranjaHoraria(horaStr) {
        if (!horaStr || !horaStr.includes(':')) return 'Sin hora registrada';
        const hora = parseInt(horaStr.split(':')[0], 10);
        if (Number.isNaN(hora)) return 'Sin hora registrada';

        if (hora >= 0 && hora <= 5) return 'Madrugada (00:00 - 05:59)';
        if (hora >= 6 && hora <= 13) return 'Mañana (06:00 - 13:59)';
        if (hora >= 14 && hora <= 21) return 'Tarde (14:00 - 21:59)';
        return 'Noche (22:00 - 23:59)';
    }

    function filaVacia(colspan, texto = 'Sin registros en este periodo.') {
        return `<tr><td colspan="${colspan}" style="text-align: center; opacity: 0.65; padding: 18px;">${texto}</td></tr>`;
    }

    function escCSV(val) {
        const str = String(val ?? '').replace(/\r?\n|\r/g, ' ').trim();
        return `"${str.replace(/"/g, '""')}"`;
    }

    window.AdminStats.Utils = {
        obtenerMesActualISO,
        obtenerFechaFichaISO,
        calcularPorcentaje,
        obtenerFranjaHoraria,
        filaVacia,
        escCSV
    };
})();