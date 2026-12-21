let pacientes = [];
const API_URL = window.buildApiUrl('/api/pacientes');

function escaparHTML(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[caracter]);
}

async function inicializarPacientes() {
    await Promise.all([cargarPatologiasSelect(), cargarPacientes()]);
}

async function cargarPatologiasSelect() {
    try {
        const resPatologias = await fetch(window.buildApiUrl('/api/patologias'));
        if (!resPatologias.ok) return;
        const patologias = await resPatologias.json();
        const selectPatologia = document.getElementById('patologia_paciente');
        if (selectPatologia && Array.isArray(patologias)) {
            selectPatologia.innerHTML = '<option value="">Sin especificar</option>';
            patologias.forEach((patologia) => {
                selectPatologia.innerHTML += `<option value="${patologia.id}">${escaparHTML(patologia.nombre)}</option>`;
            });
        }
    } catch (error) {
        console.error(error);
    }
}

async function cargarPacientes() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Error al obtener pacientes');
        const rows = await response.json();
        pacientes = Array.isArray(rows) ? rows : [];
        actualizarTablaPacientes();
    } catch (error) {
        console.error(error);
        if (typeof showAlert === 'function') showAlert('danger', 'No se pudieron cargar los pacientes');
    }
}

async function guardarPaciente(event) {
    event.preventDefault();

    const idPaciente = document.getElementById('id_paciente').value;
    const data = {
        documento: document.getElementById('historia_clinica').value.trim(),
        historia_clinica: document.getElementById('historia_clinica').value.trim(),
        nombre_completo: document.getElementById('nombre_paciente').value.trim() || null,
        id_patologia: document.getElementById('patologia_paciente').value || null,
        obra_social: document.getElementById('obra_social_paciente').value.trim() || null,
        telefono: document.getElementById('telefono_paciente').value.trim() || null,
    };

    if (!data.documento) {
        showAlert('danger', 'Ingresá el documento o número de historia clínica.');
        return;
    }

    try {
        const response = await fetch(idPaciente ? `${API_URL}/${idPaciente}` : API_URL, {
            method: idPaciente ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(result.error || result.message || 'Error al guardar paciente');
        }

        showAlert('success', idPaciente ? 'Paciente actualizado correctamente' : 'Paciente guardado correctamente');
        closeModal('modalPaciente');
        limpiarFormularioPaciente();
        await cargarPacientes();
    } catch (error) {
        console.error(error);
        showAlert('danger', error.message || 'Problema al guardar en el servidor');
    }
}

function editPaciente(id) {
    const paciente = pacientes.find((item) => String(item.id) === String(id));
    if (!paciente) return;

    document.getElementById('id_paciente').value = paciente.id;
    document.getElementById('historia_clinica').value = paciente.historia_clinica || paciente.documento || '';
    document.getElementById('nombre_paciente').value = paciente.numero_afiliado || paciente.nombre_completo || '';
    document.getElementById('obra_social_paciente').value = paciente.obra_social || '';
    document.getElementById('telefono_paciente').value = paciente.telefono || '';
    document.getElementById('tituloModalPaciente').textContent = 'Editar Paciente';
    openModal('modalPaciente');
}

async function deletePaciente(id) {
    if (!confirm('¿Eliminar este paciente?')) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('No se pudo eliminar el paciente');
        showAlert('success', 'Paciente eliminado correctamente');
        cargarPacientes();
    } catch (error) {
        console.error(error);
        showAlert('danger', 'No se pudo eliminar el paciente');
    }
}

function actualizarTablaPacientes() {
    const tbody = document.getElementById('tablaPacientes');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (pacientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No hay pacientes registrados.</td></tr>';
        return;
    }

    pacientes.forEach((p) => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${escaparHTML(p.id)}</td>
            <td>${escaparHTML(p.historia_clinica || p.documento || '-')}</td>
            <td>${escaparHTML(p.nombre_completo || '-')}</td>
            <td>${escaparHTML(p.patologia || p.obra_social || 'Sin especificar')}</td>
            <td>${escaparHTML(p.telefono || '-')}</td>
            <td class="table-actions">
                <button class="btn btn-secondary btn-small" onclick="editPaciente(${p.id})">Editar</button>
                <button class="btn btn-danger btn-small" onclick="deletePaciente(${p.id})">Eliminar</button>
            </td>
        `;
    });
}

function limpiarFormularioPaciente() {
    document.getElementById('formPaciente')?.reset();
    document.getElementById('id_paciente').value = '';
    document.getElementById('tituloModalPaciente').textContent = 'Nuevo Paciente';
}

document.addEventListener('DOMContentLoaded', inicializarPacientes);
