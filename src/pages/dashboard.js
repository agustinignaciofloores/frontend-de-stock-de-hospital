// Dashboard principal del administrador — indicadores reales de stock hospitalario

function escapeHtmlDash(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
}

function formatMoneyDash(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num.toFixed(2) : '0.00';
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

async function fetchJsonDash(path) {
    const response = await fetch(window.buildApiUrl(path));
    if (!response.ok) throw new Error(`HTTP ${response.status} en ${path}`);
    return response.json();
}

function renderStockCritico(productos) {
    const tbody = document.getElementById('tablaStockCriticoDashboard');
    if (!tbody) return;
    if (!Array.isArray(productos) || !productos.length) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;opacity:0.75;">No hay productos en stock crítico.</td></tr>';
        return;
    }
    tbody.innerHTML = productos.map((item) => `
        <tr>
            <td>${escapeHtmlDash(item.producto || '-')}</td>
            <td>${escapeHtmlDash(item.stock ?? 0)}</td>
            <td>${escapeHtmlDash(item.stock_minimo ?? 0)}</td>
        </tr>
    `).join('');
}

async function cargarDashboardAdmin() {
    const [reporteRes, requisicionesRes, personalRes] = await Promise.allSettled([
        fetchJsonDash('/api/reportes/almacen'),
        fetchJsonDash('/api/requisiciones'),
        fetchJsonDash('/api/personal'),
    ]);

    if (reporteRes.status === 'fulfilled') {
        const reporte = reporteRes.value || {};
        setText('kpi-total-productos', reporte.totalProductos ?? 0);
        setText('kpi-stock-total', reporte.stockTotal ?? 0);
        setText('kpi-bajo-minimo', reporte.bajoMinimo ?? 0);
        setText('kpi-valor-stock', `$ ${formatMoneyDash(reporte.valorStock)}`);
        setText('kpi-gasto-mes', `$ ${formatMoneyDash(reporte.gastoMes)}`);
        setText('kpi-movimientos-mes', reporte.movimientosMes ?? 0);
        renderStockCritico(reporte.topProductos);
    } else {
        console.error('Error cargando reporte de almacén:', reporteRes.reason);
        renderStockCritico([]);
    }

    if (requisicionesRes.status === 'fulfilled' && Array.isArray(requisicionesRes.value)) {
        const pendientes = requisicionesRes.value.filter((req) =>
            ['PENDIENTE', 'EN_PROCESO'].includes(String(req.estado || '').toUpperCase())
        ).length;
        setText('kpi-req-pendientes', pendientes);
    }

    if (personalRes.status === 'fulfilled' && Array.isArray(personalRes.value)) {
        const activos = personalRes.value.filter((u) => u.activo !== false).length;
        setText('kpi-personal-activo', activos);
    }

    if ([reporteRes, requisicionesRes, personalRes].some((r) => r.status === 'rejected')) {
        if (typeof showAlert === 'function') {
            showAlert('warning', 'Algunas métricas no pudieron cargarse. Verifica tu sesión y la conexión con el backend.');
        }
    }
}

document.addEventListener('DOMContentLoaded', cargarDashboardAdmin);
