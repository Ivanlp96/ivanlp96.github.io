(function () {
    'use strict';

    const raiz = document.documentElement;
    const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const punteroFino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const $ = (selector, base) => (base || document).querySelector(selector);
    const $$ = (selector, base) => Array.from((base || document).querySelectorAll(selector));

    /* ---------- Aviso flotante ---------- */

    const aviso = $('#aviso');
    let relojAviso;

    function avisar(texto) {
        if (!aviso) return;
        aviso.textContent = texto;
        aviso.classList.add('es-visible');
        clearTimeout(relojAviso);
        relojAviso = setTimeout(() => aviso.classList.remove('es-visible'), 2400);
    }

    /* ---------- Tema claro / oscuro ---------- */

    const botonTema = $('#tema');
    const colorBarra = $('meta[name="theme-color"]');

    function aplicarTema(tema) {
        raiz.setAttribute('data-theme', tema);
        if (colorBarra) colorBarra.setAttribute('content', tema === 'dark' ? '#1e181f' : '#3a2c3d');
        try { localStorage.setItem('theme', tema); } catch (e) { /* almacenamiento bloqueado */ }
    }

    if (colorBarra && raiz.getAttribute('data-theme') === 'light') colorBarra.setAttribute('content', '#3a2c3d');

    if (botonTema) {
        /* Se guarda aparte: con la transición, el atributo cambia un instante después del clic */
        let temaElegido = raiz.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

        botonTema.addEventListener('click', () => {
            const siguiente = temaElegido === 'dark' ? 'light' : 'dark';
            temaElegido = siguiente;
            const caja = botonTema.getBoundingClientRect();
            raiz.style.setProperty('--tx', (caja.left + caja.width / 2) + 'px');
            raiz.style.setProperty('--ty', (caja.top + caja.height / 2) + 'px');

            if (document.startViewTransition && !menosMovimiento) {
                document.startViewTransition(() => aplicarTema(siguiente));
            } else {
                aplicarTema(siguiente);
            }
        });
    }

    /* ---------- Menú en pantallas chicas ---------- */

    const nav = $('#nav');
    const hamburguesa = $('#hamburguesa');
    const cabecera = $('#cabecera');

    function cerrarMenu() {
        if (!nav || !hamburguesa) return;
        nav.classList.remove('es-abierto');
        cabecera.classList.remove('es-menu');
        hamburguesa.setAttribute('aria-expanded', 'false');
        hamburguesa.setAttribute('aria-label', 'Abrir menú');
    }

    if (nav && hamburguesa) {
        hamburguesa.addEventListener('click', () => {
            const abierto = nav.classList.toggle('es-abierto');
            cabecera.classList.toggle('es-menu', abierto);
            hamburguesa.setAttribute('aria-expanded', String(abierto));
            hamburguesa.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
        });
        $$('a', nav).forEach((enlace) => enlace.addEventListener('click', cerrarMenu));
        document.addEventListener('keydown', (evento) => {
            if (evento.key === 'Escape') cerrarMenu();
        });
    }

    /* ---------- Scroll: cabecera, barra de progreso, botón arriba, líneas de tiempo ---------- */

    const barra = $('#progresoScroll');
    const botonArriba = $('#arriba');
    const lineas = $$('[data-linea]');
    let cuadroPendiente = false;

    function alDesplazar() {
        cuadroPendiente = false;
        const y = window.scrollY;
        const total = document.documentElement.scrollHeight - window.innerHeight;

        if (cabecera) cabecera.classList.toggle('es-fija', y > 12);
        if (barra) barra.style.transform = 'scaleX(' + (total > 0 ? Math.min(y / total, 1) : 0) + ')';
        if (botonArriba) botonArriba.classList.toggle('es-visible', y > window.innerHeight * 0.8);

        lineas.forEach((linea) => {
            const caja = linea.getBoundingClientRect();
            const avance = (window.innerHeight * 0.7 - caja.top) / caja.height;
            linea.style.setProperty('--avance', Math.max(0, Math.min(1, avance)).toFixed(3));
        });
    }

    function pedirCuadro() {
        if (cuadroPendiente) return;
        cuadroPendiente = true;
        requestAnimationFrame(alDesplazar);
    }

    window.addEventListener('scroll', pedirCuadro, { passive: true });
    window.addEventListener('resize', pedirCuadro);
    alDesplazar();

    if (botonArriba) {
        botonArriba.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: menosMovimiento ? 'auto' : 'smooth' });
        });
    }

    /* ---------- Enlace del menú según la sección visible ---------- */

    const enlacesNav = $$('#nav a');
    const secciones = enlacesNav
        .map((enlace) => $(enlace.getAttribute('href')))
        .filter(Boolean);

    if ('IntersectionObserver' in window && secciones.length) {
        const observadorNav = new IntersectionObserver((entradas) => {
            entradas.forEach((entrada) => {
                if (!entrada.isIntersecting) return;
                enlacesNav.forEach((enlace) => {
                    const actual = enlace.getAttribute('href') === '#' + entrada.target.id;
                    enlace.classList.toggle('es-actual', actual);
                    if (actual) enlace.setAttribute('aria-current', 'true');
                    else enlace.removeAttribute('aria-current');
                });
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        secciones.forEach((seccion) => observadorNav.observe(seccion));
    }

    /* ---------- Aparición al entrar en pantalla y contadores ---------- */

    const formato = new Intl.NumberFormat('es-AR');

    function contar(elemento) {
        const meta = Number(elemento.dataset.contar);
        const sufijo = elemento.dataset.sufijo || '';
        if (menosMovimiento || !meta) {
            elemento.textContent = formato.format(meta) + sufijo;
            return;
        }
        const duracion = 1400;
        const inicio = performance.now();
        function paso(ahora) {
            const t = Math.min((ahora - inicio) / duracion, 1);
            const suavizado = 1 - Math.pow(1 - t, 4);
            elemento.textContent = formato.format(Math.round(meta * suavizado)) + (t === 1 ? sufijo : '');
            if (t < 1) requestAnimationFrame(paso);
        }
        requestAnimationFrame(paso);
    }

    const porAparecer = $$('.aparecer');

    if ('IntersectionObserver' in window) {
        const observador = new IntersectionObserver((entradas) => {
            entradas.forEach((entrada) => {
                if (!entrada.isIntersecting) return;
                const elemento = entrada.target;
                elemento.classList.add('es-visible');
                $$('[data-contar]', elemento).forEach(contar);
                observador.unobserve(elemento);
                /* Terminada la entrada, el elemento vuelve a sus transiciones normales */
                setTimeout(() => elemento.classList.remove('aparecer'), 1400);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
        porAparecer.forEach((elemento) => observador.observe(elemento));
    } else {
        porAparecer.forEach((elemento) => elemento.classList.add('es-visible'));
    }

    /* Las tarjetas de una misma fila entran escalonadas */
    $$('.proyectos .proyecto').forEach((tarjeta, indice) => {
        tarjeta.style.setProperty('--d', (indice % 3) * 0.08 + 's');
    });

    /* ---------- Texto que se escribe solo ---------- */

    const tipeo = $('#tipeo');
    const palabras = ['Laravel', 'Agentes de IA', 'SQL Server', 'Livewire 3', 'Servidores MCP', 'Vue 3', 'Docker'];

    if (tipeo && !menosMovimiento) {
        let indice = 0;
        let largo = palabras[0].length;
        let borrando = true;

        function escribir() {
            const palabra = palabras[indice];
            let espera;

            if (borrando) {
                largo -= 1;
                espera = 38;
                if (largo === 0) {
                    borrando = false;
                    indice = (indice + 1) % palabras.length;
                    espera = 260;
                }
            } else {
                largo += 1;
                espera = 75;
                if (largo === palabras[indice].length) {
                    borrando = true;
                    espera = 1900;
                }
            }

            tipeo.textContent = (borrando ? palabra : palabras[indice]).slice(0, largo);
            setTimeout(escribir, espera);
        }

        setTimeout(escribir, 2600);
    }

    /* ---------- Tarjeta del inicio que se inclina con el puntero ---------- */

    const inicio = $('#inicio');
    const tarjeta = $('#tarjeta');

    if (inicio && tarjeta && punteroFino && !menosMovimiento) {
        inicio.addEventListener('pointermove', (evento) => {
            const caja = inicio.getBoundingClientRect();
            const x = (evento.clientX - caja.left) / caja.width - 0.5;
            const y = (evento.clientY - caja.top) / caja.height - 0.5;
            tarjeta.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg');
            tarjeta.style.setProperty('--rx', (y * -10).toFixed(2) + 'deg');
        });
        inicio.addEventListener('pointerleave', () => {
            tarjeta.style.setProperty('--ry', '0deg');
            tarjeta.style.setProperty('--rx', '0deg');
        });
    }

    /* ---------- Estrellas de habilidades ---------- */

    $$('.estrellas').forEach((grupo) => {
        const nivel = Number(grupo.dataset.nivel) || 0;
        grupo.setAttribute('role', 'img');
        grupo.setAttribute('aria-label', nivel + ' de 5');
        for (let i = 0; i < 5; i += 1) {
            const estrella = document.createElement('i');
            estrella.className = (i < nivel ? 'fa-solid encendida' : 'fa-regular') + ' fa-star';
            estrella.style.setProperty('--n', i);
            estrella.setAttribute('aria-hidden', 'true');
            grupo.appendChild(estrella);
        }
    });

    /* ---------- Herramientas: entran de a una y cada pestaña resalta su fila ---------- */

    const pestanas = $$('.stack__tab');
    const gruposTec = $$('.stack__grupo');

    $$('.stack .tec').forEach((ficha, indice) => ficha.style.setProperty('--n', indice));

    pestanas.forEach((pestana) => {
        pestana.addEventListener('click', () => {
            const grupo = pestana.dataset.grupo;

            pestanas.forEach((otra) => {
                otra.classList.toggle('es-activo', otra === pestana);
                otra.setAttribute('aria-pressed', String(otra === pestana));
            });

            gruposTec.forEach((fila) => {
                const elegida = fila.dataset.grupo === grupo;
                fila.classList.toggle('es-tenue', grupo !== 'todas' && !elegida);
                if (elegida) fila.scrollIntoView({ behavior: menosMovimiento ? 'auto' : 'smooth', block: 'nearest' });
            });
        });
    });

    /* ---------- Filtro de proyectos ---------- */

    const filtros = $$('#filtros .filtro');
    const tarjetas = $$('#listaProyectos .proyecto');
    const estadoFiltros = $('#filtrosEstado');
    const sinResultados = $('#proyectosVacio');

    function filtrar(clave) {
        let visibles = 0;

        filtros.forEach((boton) => {
            const activo = boton.dataset.filtro === clave;
            boton.classList.toggle('es-activo', activo);
            boton.setAttribute('aria-pressed', String(activo));
        });

        tarjetas.forEach((tarjeta) => {
            const coincide = clave === 'todos' || tarjeta.dataset.tec.split(' ').includes(clave);
            tarjeta.classList.toggle('es-oculto', !coincide);
            tarjeta.classList.remove('es-entrando');
            if (!coincide) return;

            tarjeta.classList.remove('aparecer');
            tarjeta.style.setProperty('--orden', visibles);
            void tarjeta.offsetWidth; /* reinicia la animación de entrada */
            tarjeta.classList.add('es-entrando');
            visibles += 1;
        });

        if (estadoFiltros) {
            const nombre = (filtros.find((boton) => boton.dataset.filtro === clave) || {}).textContent || '';
            estadoFiltros.textContent = clave === 'todos'
                ? visibles + ' áreas'
                : visibles + (visibles === 1 ? ' área con ' : ' áreas con ') + nombre.replace(/\s+/g, ' ').trim();
        }
        if (sinResultados) sinResultados.hidden = visibles > 0;
    }

    filtros.forEach((boton) => {
        boton.addEventListener('click', () => filtrar(boton.dataset.filtro));
    });

    tarjetas.forEach((tarjeta) => {
        tarjeta.addEventListener('animationend', () => tarjeta.classList.remove('es-entrando'));
    });

    /* ---------- Copiar el correo ---------- */

    const botonCorreo = $('#copiarCorreo');
    const textoCopiar = $('#copiarTexto');

    function copiar(texto) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(texto);
        }
        return new Promise((resolver, rechazar) => {
            const campo = document.createElement('textarea');
            campo.value = texto;
            campo.setAttribute('readonly', '');
            campo.style.position = 'fixed';
            campo.style.opacity = '0';
            document.body.appendChild(campo);
            campo.select();
            const copiado = document.execCommand('copy');
            campo.remove();
            if (copiado) resolver(); else rechazar(new Error('No se pudo copiar'));
        });
    }

    if (botonCorreo) {
        botonCorreo.addEventListener('click', () => {
            const correo = botonCorreo.dataset.correo;
            copiar(correo).then(() => {
                botonCorreo.classList.add('es-copiado');
                if (textoCopiar) textoCopiar.textContent = 'Copiado';
                avisar('Correo copiado al portapapeles');
                setTimeout(() => {
                    botonCorreo.classList.remove('es-copiado');
                    if (textoCopiar) textoCopiar.textContent = 'Copiar';
                }, 2200);
            }).catch(() => {
                window.location.href = 'mailto:' + correo;
            });
        });
    }

    /* ---------- Descarga del CV ---------- */

    $$('[data-descarga]').forEach((enlace) => {
        enlace.addEventListener('click', () => {
            enlace.classList.remove('es-descargado');
            void enlace.offsetWidth;
            enlace.classList.add('es-descargado');
            avisar('Descargando el CV en PDF');
        });
    });

    /* ---------- Año del pie ---------- */

    const anio = $('#anio');
    if (anio) anio.textContent = new Date().getFullYear();
})();
