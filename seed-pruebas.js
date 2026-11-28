const db = require('./database.js');

const CANTIDAD = parseInt(process.argv[2], 10) || 1200;
const MODO_LIMPIAR = process.argv.includes('--limpiar');

// Centro de Valladolid, Yucatán (radio urbano aproximado)
// Cabecera municipal y comisarías principales de Valladolid, Yucatán
const ZONAS_MUNICIPIO = [
    { nombre: 'Cabecera Municipal (Valladolid)', lat: 20.6896, lng: -88.2022, radio: 0.022, esCabecera: true },
    { nombre: 'Comisaría Popolá', lat: 20.7325, lng: -88.2378, radio: 0.006, esCabecera: false },
    { nombre: 'Comisaría Yalcobá', lat: 20.8083, lng: -88.0436, radio: 0.007, esCabecera: false },
    { nombre: 'Comisaría Xocén', lat: 20.5989, lng: -88.1636, radio: 0.006, esCabecera: false },
    { nombre: 'Comisaría Kanxoc', lat: 20.6172, lng: -88.0994, radio: 0.006, esCabecera: false },
    { nombre: 'Comisaría Dzitnup', lat: 20.6486, lng: -88.2439, radio: 0.005, esCabecera: false },
    { nombre: 'Comisaría Pixoy', lat: 20.7133, lng: -88.2608, radio: 0.005, esCabecera: false },
    { nombre: 'Comisaría Ebtún', lat: 20.6644, lng: -88.2583, radio: 0.005, esCabecera: false },
    { nombre: 'Comisaría Tixhualactún', lat: 20.6656, lng: -88.1494, radio: 0.005, esCabecera: false },
    { nombre: 'Comisaría Tikuch', lat: 20.6975, lng: -88.1114, radio: 0.005, esCabecera: false },
    { nombre: 'Comisaría Tesoco', lat: 20.7322, lng: -88.1486, radio: 0.005, esCabecera: false },
    { nombre: 'Comisaría Tahmuy', lat: 20.7528, lng: -88.1653, radio: 0.005, esCabecera: false }
];

const ESTADOS_VERACIDAD = [
    { estado: 'LISTO', veracidad: 'Verdadera' },
    { estado: 'LISTO', veracidad: 'Verdadera' },
    { estado: 'LISTO', veracidad: 'Verdadera' },
    { estado: 'LISTO', veracidad: 'Falsa' },
    { estado: 'CANALIZADO', veracidad: 'Canalizado' },
    { estado: 'PENDIENTE', veracidad: 'Pendiente' }
];

const CALLES = [
    'Calle 41 x 40 y 42',
    'Calle 39 x 44 y 46',
    'Calle 42 x 35 y 37',
    'Calle 40 x 47 y 49',
    'Av. Zaci-Hual x 32',
    'Periférico Norte Km 3',
    'Calle 50 x 33 y 35',
    'Calle 28 x 41 y 43'
];

function azar(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function obtenerTabla(sql) {
    return new Promise((resolve) => {
        db.all(sql, [], (err, rows) => resolve(err ? [] : rows));
    });
}

function fechaAleatoriaUltimosMeses(mesesAtras = 3) {
    const hoy = new Date();
    const diasAtras = Math.floor(Math.random() * (mesesAtras * 30));
    const f = new Date(hoy.getTime() - diasAtras * 24 * 60 * 60 * 1000);
    const y = f.getFullYear();
    const m = String(f.getMonth() + 1).padStart(2, '0');
    const d = String(f.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function horaAleatoria() {
    const h = String(Math.floor(Math.random() * 24)).padStart(2, '0');
    const m = String(Math.floor(Math.random() * 60)).padStart(2, '0');
    return `${h}:${m}`;
}

async function limpiarPruebas() {
    return new Promise((resolve, reject) => {
        db.run("DELETE FROM fichas WHERE descripcion LIKE '[PRUEBA]%'", function (err) {
            if (err) reject(err);
            else {
                console.log(`✓ Se eliminaron ${this.changes} fichas de prueba.`);
                resolve();
            }
        });
    });
}

async function generarPruebas() {
    // 1. Inspeccionar columnas reales de la tabla fichas
    const infoCols = await obtenerTabla("PRAGMA table_info(fichas)");
    const nombresCols = new Set(infoCols.map(c => c.name));

    if (nombresCols.size === 0) {
        throw new Error('No se encontró la tabla "fichas" en la base de datos.');
    }

    // 2. Leer catálogos existentes (con respaldos por si alguno está vacío)
    const auxiliosRows = await obtenerTabla("SELECT nombre FROM tipos_auxilio");
    const coloniasRows = await obtenerTabla("SELECT nombre FROM colonias");
    const unidadesRows = await obtenerTabla("SELECT nombre FROM unidades");
    const mediosRows = await obtenerTabla("SELECT nombre FROM medios_reporte");
    const usuariosRows = await obtenerTabla("SELECT id, nombre_completo, username FROM usuarios");

    const auxilios = auxiliosRows.length ? auxiliosRows.map(r => r.nombre) : ['Accidente de Tránsito', 'Persona Lesionada', 'Incendio de Maleza', 'Auxilio Vial', 'Fuga de Gas'];
    const colonias = coloniasRows.length ? coloniasRows.map(r => r.nombre) : ['Centro', 'Candelaria', 'Santa Ana', 'San Juan', 'Sisal', 'Bacalar', 'Fernando Novelo'];
    const unidades = unidadesRows.length ? unidadesRows.map(r => r.nombre) : ['Unidad 01', 'Unidad 02', 'Ambulancia 04', 'Pipa 03', 'Rescate 05'];
    const medios = mediosRows.length ? mediosRows.map(r => r.nombre) : ['911', 'Radio Operador', 'Llamada Directa', 'Reporte Ciudadano'];
    const usuarios = usuariosRows.length ? usuariosRows : [{ id: 1, nombre_completo: 'Operador Prueba', username: 'prueba' }];

    // 3. Mapear columnas disponibles dinámicamente
    const columnasInsert = [];
    const construirValores = () => {
        const aux = azar(auxilios);
        const uni = azar(unidades);
        const med = azar(medios);
        const usr = azar(usuarios);
        const combo = azar(ESTADOS_VERACIDAD);
        const fecha = fechaAleatoriaUltimosMeses(3);
        const hora = horaAleatoria();

        // 60% en cabecera municipal, 40% distribuido en comisarías
        const usarCabecera = Math.random() < 0.6;
        const zona = usarCabecera
            ? ZONAS_MUNICIPIO[0]
            : azar(ZONAS_MUNICIPIO.slice(1));

        const coloniaAsignada = zona.esCabecera ? azar(colonias) : zona.nombre;
        const dir = zona.esCabecera ? azar(CALLES) : `Calle Principal / Centro, ${zona.nombre}`;
        const desc = `[PRUEBA] Reporte simulado de ${aux.toLowerCase()} atendido en ${coloniaAsignada}.`;

        const lat = (zona.lat + (Math.random() - 0.5) * zona.radio).toFixed(6);
        const lng = (zona.lng + (Math.random() - 0.5) * zona.radio).toFixed(6);

        const mapaDatos = {
            user_id: usr.id,
            titulo: aux,
            tipo_auxilio: aux,
            tipoAuxilio: aux,
            descripcion: desc,
            unidad: uni,
            estado: combo.estado,
            fecha: fecha,
            hora: hora,
            medio: med,
            direccion: dir,
            colonia: coloniaAsignada,
            veracidad: combo.veracidad,
            capturista: usr.nombre_completo || usr.username,
            latitud: lat,
            longitud: lng,
            lat: lat,
            lng: lng
        };

        return columnasInsert.map(c => mapaDatos[c]);
    };

    const candidatas = [
        'user_id', 'titulo', 'tipo_auxilio', 'tipoAuxilio', 'descripcion',
        'unidad', 'estado', 'fecha', 'hora', 'medio', 'direccion',
        'colonia', 'veracidad', 'capturista', 'latitud', 'longitud', 'lat', 'lng'
    ];
    candidatas.forEach(col => {
        if (nombresCols.has(col)) columnasInsert.push(col);
    });

    const placeholders = columnasInsert.map(() => '?').join(', ');
    const sqlInsert = `INSERT INTO fichas (${columnasInsert.join(', ')}) VALUES (${placeholders})`;

    await new Promise((resolve, reject) => {
        db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            const stmt = db.prepare(sqlInsert);

            for (let i = 0; i < CANTIDAD; i++) {
                stmt.run(construirValores());
            }

            stmt.finalize();
            db.run('COMMIT', (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    });

    console.log(`✓ Se insertaron ${CANTIDAD} fichas de prueba correctamente.`);
}

(async () => {
    try {
        // Breve pausa para permitir que database.js inicialice la conexión
        await new Promise(r => setTimeout(r, 300));

        if (MODO_LIMPIAR) {
            await limpiarPruebas();
        } else {
            await generarPruebas();
        }
    } catch (error) {
        console.error('Error en script de pruebas:', error.message);
    } finally {
        db.close();
    }
})();