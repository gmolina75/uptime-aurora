(() => {
    'use strict';

    const initialServices = () => [
        { id: 1, name: 'Sitio web', url: 'https://web.example.com', type: 'HTTPS', state: 'up', latency: 124, ssl: '86 días', interval: 60 },
        { id: 2, name: 'API de producción', url: 'https://api.example.com', type: 'HTTPS', state: 'up', latency: 86, ssl: '72 días', interval: 60 },
        { id: 3, name: 'Base de datos', url: 'db.example.com:5432', type: 'TCP', state: 'up', latency: 12, ssl: 'No aplica', interval: 60 }
    ];
    const labels = { up: 'Operativo', down: 'Con incidencia', paused: 'Pausado' };
    const byId = id => document.getElementById(id);
    let services = initialServices();
    let selectedId = 1;
    let nextId = 4;
    const filter = byId('demo-filter');
    const form = byId('demo-form');
    const urlInput = byId('monitor-url');
    const detail = document.querySelector('.demo-detail');

    function render() {
        const visible = services.filter(service => filter.value === 'all' || service.state === filter.value);
        if (!visible.some(service => service.id === selectedId)) selectedId = visible[0]?.id ?? null;
        const list = byId('demo-list');
        list.replaceChildren();
        if (!visible.length) {
            const empty = document.createElement('p');
            empty.className = 'empty-services';
            empty.textContent = 'No hay servicios con este estado. Selecciona «Todos» para volver a verlos.';
            list.append(empty);
        }
        for (const service of visible) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'service-button';
            button.setAttribute('aria-pressed', String(service.id === selectedId));
            const name = document.createElement('strong');
            name.textContent = service.name;
            const state = document.createElement('span');
            state.textContent = `${service.type} · ${labels[service.state]}`;
            button.append(name, state);
            button.addEventListener('click', () => {
                selectedId = service.id;
                render();
                list.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
            });
            list.append(button);
        }
        const service = services.find(item => item.id === selectedId);
        detail.hidden = !service;
        if (!service) return;
        byId('detail-title').textContent = service.name;
        byId('detail-url').textContent = `${service.url} · Cada ${service.interval} s`;
        byId('detail-state').textContent = labels[service.state];
        byId('detail-state').dataset.state = service.state;
        byId('detail-uptime').textContent = service.state === 'down' ? '98.61%' : '99.98%';
        byId('detail-latency').textContent = service.state === 'up' ? `${service.latency} ms` : 'Sin lectura';
        byId('detail-ssl').textContent = service.ssl;
        byId('demo-history').replaceChildren();
        for (let index = 0; index < 30; index++) {
            const bar = document.createElement('span');
            if (index >= 25 && service.state !== 'up') bar.className = service.state === 'down' ? 'failed' : 'paused';
            bar.setAttribute('aria-hidden', 'true');
            byId('demo-history').append(bar);
        }
        byId('demo-history').setAttribute('aria-label', service.state === 'up' ? '30 comprobaciones de ejemplo correctas' : `25 comprobaciones correctas y 5 ${service.state === 'down' ? 'fallidas' : 'pausadas'}, de ejemplo`);
        byId('detail-message').textContent = service.state === 'up'
            ? 'Ejemplo: servicio disponible. Las métricas son ficticias.'
            : service.state === 'down'
                ? 'Incidencia simulada: el servicio no responde. En Aurora puedes configurar alertas y publicar un aviso en tu página de estado.'
                : 'Monitor pausado en la demo. Reanúdalo para volver al ejemplo operativo.';
        byId('demo-incident').textContent = service.state === 'down' ? 'Simular recuperación' : 'Simular caída';
        byId('demo-incident').disabled = service.state === 'paused';
        byId('demo-pause').textContent = service.state === 'paused' ? 'Reanudar monitor' : 'Pausar monitor';
    }

    filter.addEventListener('change', render);
    byId('demo-incident').addEventListener('click', () => {
        const service = services.find(item => item.id === selectedId);
        if (!service || service.state === 'paused') return;
        service.state = service.state === 'down' ? 'up' : 'down';
        render();
    });
    byId('demo-pause').addEventListener('click', () => {
        const service = services.find(item => item.id === selectedId);
        if (!service) return;
        service.state = service.state === 'paused' ? 'up' : 'paused';
        render();
    });
    byId('demo-reset').addEventListener('click', () => {
        services = initialServices();
        selectedId = 1;
        nextId = 4;
        filter.value = 'all';
        form.reset();
        urlInput.setCustomValidity('');
        byId('guide-feedback').textContent = '';
        render();
    });
    urlInput.addEventListener('input', () => urlInput.setCustomValidity(''));
    form.addEventListener('submit', event => {
        event.preventDefault();
        const nameInput = byId('monitor-name');
        nameInput.setCustomValidity(nameInput.value.trim() ? '' : 'Escribe un nombre para el monitor.');
        let url;
        try { url = new URL(urlInput.value); } catch { /* Native validation supplies the URL error. */ }
        urlInput.setCustomValidity(url && ['http:', 'https:'].includes(url.protocol) ? '' : 'Introduce una URL que empiece por http:// o https://.');
        if (!form.reportValidity()) return;
        const service = {
            id: nextId++, name: nameInput.value.trim(), url: url.href,
            type: url.protocol === 'https:' ? 'HTTPS' : 'HTTP', state: 'up', latency: 124,
            ssl: url.protocol === 'https:' ? '86 días' : 'No aplica', interval: Number(byId('monitor-interval').value)
        };
        services.push(service);
        selectedId = service.id;
        filter.value = 'all';
        render();
        byId('guide-feedback').textContent = `«${service.name}» se añadió a la demo. Consulta su ejemplo en el panel de arriba; no se ha creado un monitor real.`;
    });
    byId('monitor-name').addEventListener('input', event => event.target.setCustomValidity(''));
    render();
    document.querySelector('.demo-app').hidden = false;
    form.hidden = false;
})();
