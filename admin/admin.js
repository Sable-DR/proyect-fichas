// Encabezado y menú desplegable
const currentFullName = localStorage.getItem('userFullName') || localStorage.getItem('userName') || 'Usuario';
document.getElementById('header-username').textContent = 'Hola, ' + currentFullName;

const menuBtn = document.getElementById('user-menu-btn');
const dropdownMenu = document.getElementById('dropdown-menu');

menuBtn.addEventListener('click', (event) => {
    dropdownMenu.classList.toggle('show');
    event.stopPropagation();
});

window.addEventListener('click', (event) => {
    if (!event.target.closest('.user-menu-container') && dropdownMenu.classList.contains('show')) {
        dropdownMenu.classList.remove('show');
    }
});

document.getElementById('btn-logout').addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('userId');
    localStorage.removeItem('userFullName');
    localStorage.removeItem('userName');
    localStorage.removeItem('userRol');
    window.location.href = '../login/index.html';
});

// Control de permisos por rol
const esSuperAdminSesion = localStorage.getItem('userRol') === 'superadmin';

// Navegación entre pestañas del panel lateral
const tabUsuarios = document.getElementById('tab-usuarios');
const tabConfig = document.getElementById('tab-configuracion');
const tabReportes = document.getElementById('tab-reportes');
const btnRespaldar = document.getElementById('btn-respaldar-db');
const btnRestaurarDB = document.getElementById('btn-restaurar-db');
btnRestaurarDB?.addEventListener('click', (e) => {
    e.preventDefault();

    const modalConfirm = document.getElementById('modal-confirm');
    const titulo = document.getElementById('confirm-titulo');
    const mensaje = document.getElementById('confirm-mensaje');
    const btnCancelar = document.getElementById('confirm-btn-cancelar');
    const btnAceptar = document.getElementById('confirm-btn-aceptar');

    titulo.textContent = 'Restaurar Base de Datos';
    mensaje.textContent = 'Se reemplazarán los datos actuales con el archivo de respaldo que elijas (se guardará una copia de seguridad automática antes). La aplicación se reiniciará al finalizar. ¿Deseas continuar?';
    modalConfirm.style.display = 'flex';

    const cerrar = () => { modalConfirm.style.display = 'none'; };

    btnCancelar.onclick = cerrar;
    btnAceptar.onclick = async () => {
        cerrar();
        const res = await window.api.restaurarBD();

        if (res.canceled) return;

        if (res.success) {
            window.AdminUtils.mostrarToast('Base de datos restaurada correctamente. Reiniciando sistema...', 'success');
            setTimeout(() => {
                window.api.reiniciarApp();
            }, 1500);
        } else {
            window.AdminUtils.mostrarToast('Error al restaurar: ' + res.message, 'error');
        }
    };
});
const cardUsuarios = document.getElementById('card-usuarios');
const cardConfig = document.getElementById('card-configuracion');
const cardReportes = document.getElementById('card-reportes');

if (!esSuperAdminSesion) {
    if (tabConfig) tabConfig.remove();
    if (cardConfig) cardConfig.remove();
    if (btnRespaldar) btnRespaldar.remove();
}

function activarPestana(tabSeleccionada, cardSeleccionada) {
    [tabUsuarios, tabConfig, tabReportes].forEach(t => {
        if (t) t.classList.remove('active');
    });
    [cardUsuarios, cardConfig, cardReportes].forEach(c => {
        if (c) c.style.display = 'none';
    });

    if (tabSeleccionada) tabSeleccionada.classList.add('active');
    if (cardSeleccionada) cardSeleccionada.style.display = 'block';
}

tabUsuarios.addEventListener('click', (e) => {
    e.preventDefault();
    activarPestana(tabUsuarios, cardUsuarios);
    window.AdminUsuarios.cargarUsuarios();
});

if (tabConfig && esSuperAdminSesion) {
    tabConfig.addEventListener('click', (e) => {
        e.preventDefault();
        activarPestana(tabConfig, cardConfig);
        window.AdminCatalogos.cargarCatalogosAdmin();
    });
}

if (tabReportes) {
    tabReportes.addEventListener('click', (e) => {
        e.preventDefault();
        activarPestana(tabReportes, cardReportes);
        window.AdminEstadisticas.cargarEstadisticas();
    });
}

// Carga inicial
window.AdminUsuarios.cargarUsuarios();
inicializarLogoMunicipioUI();

// Respaldo manual de base de datos
if (btnRespaldar && esSuperAdminSesion) {
    btnRespaldar.addEventListener('click', async (e) => {
        e.preventDefault();
        const res = await window.api.respaldarBD();

        if (res.canceled) return;

        if (res.success) {
            window.AdminUtils.mostrarToast('Respaldo de base de datos guardado con éxito.');
        } else {
            window.AdminUtils.mostrarToast('Error al respaldar: ' + res.message, 'error');
        }
    });
}

async function inicializarLogoMunicipioUI() {
    const imgEl = document.getElementById('preview-logo-municipio');
    const placeholderEl = document.getElementById('preview-logo-placeholder');
    const btnSubir = document.getElementById('btn-subir-logo-municipio');
    const btnEliminar = document.getElementById('btn-eliminar-logo-municipio');
    if (!imgEl || !btnSubir) return;

    const actualizarVista = (dataUrl) => {
        if (dataUrl) {
            imgEl.src = dataUrl;
            imgEl.style.display = 'block';
            if (placeholderEl) placeholderEl.style.display = 'none';
            if (btnEliminar) btnEliminar.style.display = 'inline-block';
        } else {
            imgEl.removeAttribute('src');
            imgEl.style.display = 'none';
            if (placeholderEl) placeholderEl.style.display = 'block';
            if (btnEliminar) btnEliminar.style.display = 'none';
        }
    };

    const actual = await window.api.obtenerLogoMunicipio();
    if (actual?.success) actualizarVista(actual.dataUrl);

    btnSubir.addEventListener('click', async () => {
        const res = await window.api.subirLogoMunicipio();
        if (res?.canceled) return;
        if (res?.success) {
            actualizarVista(res.dataUrl);
            window.AdminUtils.mostrarToast('Logo municipal actualizado correctamente.');
        } else {
            window.AdminUtils.mostrarToast('Error al cargar logo: ' + res?.message, 'error');
        }
    });

    btnEliminar?.addEventListener('click', async () => {
        const res = await window.api.eliminarLogoMunicipio();
        if (res?.success) {
            actualizarVista('');
            window.AdminUtils.mostrarToast('Logo municipal eliminado.');
        }
    });
}