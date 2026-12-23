// Idiomas de la web: español (original) e inglés.
// - t(clave): textos de la interfaz.
// - td(texto): traduce los textos que vienen de la base de datos (escritos en español).
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";

export type Lang = "es" | "en";
export const LANGS: Lang[] = ["es", "en"];

const UI = {
  "nav.favorites": ["Mis favoritos", "My favorites"],
  "nav.timer": ["Cronómetro", "Timer"],
  "nav.train": ["Modo entrenamiento", "Training mode"],
  "train.title": ["Modo entrenamiento", "Training mode"],
  "train.sub": ["Elige qué quieres practicar. Haz la mezcla en tu cubo, resuelve el caso con su algoritmo y comprueba la solución.", "Choose what to practice. Apply the scramble to your cube, solve the case with its algorithm and check the solution."],
  "train.puzzle": ["Puzzle", "Puzzle"],
  "train.method": ["Método", "Method"],
  "train.step": ["Paso", "Step"],
  "train.groupsHint": ["Este paso tiene muchos casos: elige uno o varios grupos y después sus casos.", "This step has many cases: pick one or more groups and then their cases."],
  "train.pickTitle": ["Casos que quieres entrenar", "Cases you want to train"],
  "train.pickStep": ["Casos de {step} que quieres entrenar", "{step} cases you want to train"],
  "train.steps": ["Pasos del entrenamiento:", "Steps in this training:"],
  "train.addStep": ["＋ Añadir paso", "＋ Add step"],
  "train.removeStep": ["Quitar este paso del entrenamiento", "Remove this step from the training"],
  "train.stepsHint": ["Con «＋ Añadir paso» puedes juntar casos de otros pasos o métodos en el mismo entrenamiento.", "With «＋ Add step» you can mix cases from other steps or methods in the same training."],
  "train.stepsHintMany": ["Toca un paso para elegir sus casos. Al entrenar, salen mezclados los de todos los pasos.", "Tap a step to pick its cases. When training, cases from all steps come up mixed."],
  "train.pickHint": ["Toca un caso para quitarlo o ponerlo, o marca un grupo entero.", "Tap a case to remove or add it, or check a whole group."],
  "train.picked": ["{k} de {n} casos elegidos", "{k} of {n} cases selected"],
  "train.all": ["Todos", "All"],
  "train.none": ["Ninguno", "None"],
  "train.showGroup": ["Ver casos", "Show cases"],
  "train.hideGroup": ["Ocultar", "Hide"],
  "train.start": ["Empezar a entrenar ({n})", "Start training ({n})"],
  "train.training": ["Entrenando {n} casos", "Training {n} cases"],
  "train.trainingSteps": ["Entrenando {n} casos de {k} pasos", "Training {n} cases from {k} steps"],
  "train.change": ["Cambiar casos", "Change cases"],
  "train.showCase": ["Ver el caso antes de resolverlo", "Show the case before solving it"],
  "train.timer": ["Cronometrar cada caso", "Time each case"],
  "train.sim": ["Ver la mezcla en el simulador", "Show the scramble in the simulator"],
  "train.simHint": ["Empieza con el cubo resuelto, amarillo arriba y verde delante, y pulsa ▶ Reproducir o cada movimiento para verlo en el cubo.", "Start with a solved cube, yellow on top and green in front, and press ▶ Play or each move to see it on the cube."],
  "train.simHintOther": ["Empieza con el puzzle resuelto y pulsa ▶ Reproducir o cada movimiento para verlo en el puzzle.", "Start with a solved puzzle and press ▶ Play or each move to see it on the puzzle."],
  "train.scramble": ["Mezcla", "Scramble"],
  "train.progress": ["Caso {k} de {n} en esta vuelta", "Case {k} of {n} in this round"],
  "train.reveal": ["Ver solución", "Show solution"],
  "train.next": ["Siguiente caso", "Next case"],
  "train.hintTimer": ["Mantén pulsada la barra espaciadora (en el móvil, el tiempo) hasta que se ponga verde y suelta para empezar. Cualquier tecla o toque lo para; después, otra pulsación para el siguiente caso.", "Hold the space bar (on mobile, the time) until it turns green, then release to start. Any key or tap stops it; then press again for the next case."],
  "train.hintNoTimer": ["Barra espaciadora para ver la solución y otra vez para el siguiente caso.", "Space bar to show the solution and again for the next case."],
  "train.yourFav": ["Tu algoritmo favorito", "Your favorite algorithm"],
  "train.topAlg": ["El algoritmo más votado", "The most voted algorithm"],
  "train.noAlg": ["Este caso aún no tiene algoritmos.", "This case has no algorithms yet."],
  "train.empty": ["No hay casos con esta selección.", "No cases match this selection."],
  "train.session": ["Esta sesión", "This session"],
  "train.mean": ["Media", "Mean"],
  "train.reset": ["Empezar de nuevo", "Start over"],
  "train.thisStep": ["🎯 Entrenar este paso", "🎯 Train this step"],
  "method.sharedStep": ["Este paso es el mismo que en otro método: se abre su página", "This step is shared with another method: opens its page"],
  "moves.show": ["Mostrar movimientos", "Show moves"],
  "moves.hide": ["Ocultar movimientos", "Hide moves"],
  "moves.legend": ["Cada letra gira una cara 90° en el sentido de las agujas del reloj, mirándola de frente. Con ' gira al revés y con 2, media vuelta. El cubo tiene el amarillo arriba y el verde delante, como en el simulador.", "Each letter turns a face 90° clockwise, as seen looking straight at it. With ' it turns the other way and with 2, half a turn. The cube has yellow on top and green in front, as in the simulator."],
  "moves.prime": [" · al revés", " · counterclockwise"],
  "moves.double": [" · media vuelta", " · half turn"],
  "moves.R": ["Derecha", "Right"],
  "moves.L": ["Izquierda", "Left"],
  "moves.U": ["Arriba", "Up"],
  "moves.D": ["Abajo", "Down"],
  "moves.F": ["Delante", "Front"],
  "moves.B": ["Detrás", "Back"],
  "moves.wide": ["Dos capas de la derecha", "Two right layers"],
  "moves.wide3": ["Tres capas de la derecha", "Three right layers"],
  "moves.inner": ["Segunda capa de la derecha", "Second layer from the right"],
  "moves.M": ["Capa del medio, como L", "Middle layer, like L"],
  "moves.E": ["Capa del medio, como D", "Middle layer, like D"],
  "moves.S": ["Capa del medio, como F", "Middle layer, like F"],
  "moves.x": ["Todo el cubo, como R", "Whole cube, like R"],
  "moves.y": ["Todo el cubo, como U", "Whole cube, like U"],
  "moves.z": ["Todo el cubo, como F", "Whole cube, like F"],
  "timer.title": ["Cronómetro", "Timer"],
  "timer.puzzle": ["Puzzle", "Puzzle"],
  "timer.inspection": ["Inspección de 15 s", "15 s inspection"],
  "timer.new": ["Nueva mezcla", "New scramble"],
  "timer.showScr": ["Mostrar la mezcla", "Show the scramble"],
  "timer.show3d": ["Ver el puzzle en 3D", "Show the puzzle in 3D"],
  "timer.showTime": ["Ver el tiempo mientras resuelvo", "Show the time while solving"],
  "timer.solving": ["Resolviendo…", "Solving…"],
  "timer.hint": ["Mantén pulsada la barra espaciadora (en el móvil, el tiempo) hasta que se ponga verde y suelta para empezar. Cualquier tecla lo para; Esc cancela.", "Hold the space bar (on mobile, the time) until it turns green, then release to start. Any key stops it; Esc cancels."],
  "timer.hintInspect": ["Pulsa la barra espaciadora para empezar la inspección; luego mantenla pulsada hasta que se ponga verde y suelta para empezar.", "Press the space bar to start inspection, then hold it until it turns green and release to start."],
  "timer.stats": ["Estadísticas", "Statistics"],
  "timer.current": ["Actual", "Current"],
  "timer.best": ["Mejor", "Best"],
  "timer.single": ["Tiempo", "Single"],
  "timer.aoN": ["Media de {n}", "Average of {n}"],
  "timer.mean": ["Media de todos", "Overall mean"],
  "timer.count": ["Resoluciones", "Solves"],
  "timer.times": ["Tiempos", "Times"],
  "timer.empty": ["Aún no hay tiempos de este puzzle.", "No times for this puzzle yet."],
  "timer.delete": ["Borrar", "Delete"],
  "timer.savedProfile": ["Los tiempos se guardan en tu perfil. De uno en uno, solo se puede cambiar o borrar el último.", "Times are saved to your profile. One by one, only the last one can be changed or deleted."],
  "timer.clear": ["Borrar todos los tiempos", "Delete all times"],
  "timer.confirmClear": ["¿Borrar todos tus tiempos de {puzzle}? No se pueden recuperar.", "Delete all your {puzzle} times? This cannot be undone."],
  "timer.loginRest": [" para guardar tus tiempos en tu perfil; si no, se pierden al salir de la página.", " to save your times to your profile; otherwise they are lost when you leave the page."],
  "timer.saveError": ["No se pudo guardar en tu perfil. Comprueba la conexión y vuelve a cargar la página.", "Could not save to your profile. Check your connection and reload the page."],
  "timer.previewTitle": ["Mezcla", "Scramble"],
  "timer.preview": ["Así queda el puzzle después de hacer la mezcla.", "The puzzle after applying the scramble."],
  "timer.preview3d": ["Así queda el puzzle después de hacer la mezcla. Arrastra el de 3D para girarlo.", "The puzzle after applying the scramble. Drag the 3D one to turn it around."],
  "nav.logout": ["Salir", "Log out"],
  "nav.login": ["Entrar", "Log in"],
  "nav.account": ["Mi cuenta", "My account"],
  "nav.admin": ["Panel de administración", "Admin panel"],
  "case.adminDelete": ["Quitar de la web (administrador)", "Remove from the site (admin)"],
  "case.confirmRemove": ["¿Quitar este algoritmo de la web? Podrás recuperarlo, con sus votos, desde el panel de administración.", "Remove this algorithm from the site? You can restore it, with its votes, from the admin panel."],
  "admin.title": ["Administración", "Administration"],
  "admin.tabActivity": ["Actividad", "Activity"],
  "admin.tabAlgs": ["Algoritmos", "Algorithms"],
  "admin.tabUsers": ["Usuarios", "Users"],
  "admin.period": ["Periodo", "Period"],
  "admin.lastDays": ["Últimos {n} días", "Last {n} days"],
  "admin.visits": ["Visitas", "Visits"],
  "admin.views": ["Páginas vistas", "Page views"],
  "admin.appVisits": ["Desde la app", "From the app"],
  "admin.newUsers": ["Usuarios nuevos", "New users"],
  "admin.newAlgs": ["Algoritmos añadidos", "Algorithms added"],
  "admin.votes": ["Votos", "Votes"],
  "admin.solves": ["Tiempos", "Solves"],
  "admin.favorites": ["Favoritos", "Favorites"],
  "admin.allTime": ["Desde el principio", "All time"],
  "admin.users": ["Usuarios", "Users"],
  "admin.userAlgs": ["Algoritmos de usuarios", "User algorithms"],
  "admin.officialAlgs": ["Algoritmos oficiales", "Official algorithms"],
  "admin.removedAlgs": ["Algoritmos quitados", "Removed algorithms"],
  "admin.chartTitle": ["Visitas por día", "Visits per day"],
  "admin.chartNote": ["Las visitas se cuentan desde que se publicó el panel, de forma anónima. No cuentan las tuyas.", "Visits are counted anonymously since the panel was published. Yours are not counted."],
  "admin.tableToggle": ["Ver los datos de cada día", "See each day's data"],
  "admin.day": ["Día", "Day"],
  "admin.topPages": ["Páginas más vistas", "Most viewed pages"],
  "admin.recentUsers": ["Últimos registros", "Latest sign-ups"],
  "admin.recentAlgs": ["Últimos algoritmos añadidos", "Latest algorithms added"],
  "admin.none": ["Nada todavía.", "Nothing yet."],
  "admin.added": ["Añadidos", "Added"],
  "admin.removed": ["Quitados de la web", "Removed from the site"],
  "admin.algsHint": ["Para añadir un algoritmo oficial o quitar uno de la base de datos, abre la página de su caso: como administrador puedes borrar cualquier algoritmo (✕) y los que añades se muestran como oficiales.", "To add an official algorithm or remove one from the database, open its case page: as an administrator you can delete any algorithm (✕) and the ones you add are shown as official."],
  "admin.removedHint": ["Siguen guardados con sus votos y favoritos: al recuperarlos vuelven a aparecer como antes.", "They are kept with their votes and favorites: restoring one brings it back as it was."],
  "admin.publishNote": ["Para que lleguen a toda la web publicada (también a las páginas para buscadores), pulsa «Publicar cambios».", "To bring them to the whole published site (including the pages for search engines), press “Publish changes”."],
  "admin.official": ["oficial", "official"],
  "admin.by": ["por {name}", "by {name}"],
  "admin.delete": ["Borrar", "Delete"],
  "admin.restore": ["Recuperar", "Restore"],
  "admin.confirmDeleteAdded": ["¿Borrar este algoritmo? Se borra del todo, con sus votos.", "Delete this algorithm? It is deleted for good, with its votes."],
  "admin.more": ["Cargar más", "Load more"],
  "admin.name": ["Nombre", "Name"],
  "admin.email": ["Email", "Email"],
  "admin.registered": ["Registro", "Signed up"],
  "admin.algs": ["Algs.", "Algs"],
  "admin.favs": ["Favs.", "Favs"],
  "admin.you": ["admin", "admin"],
  "admin.count": ["{n} en total", "{n} in total"],
  "admin.forbidden": ["Esta página es solo para administradores.", "This page is for administrators only."],
  "admin.error": ["No se pudieron cargar los datos. Comprueba la conexión y vuelve a intentarlo.", "Could not load the data. Check your connection and try again."],
  "case.editAlg": ["Editar algoritmo (administrador)", "Edit algorithm (admin)"],
  "case.editHint": ["Se comprueba que resuelve el caso, como al añadirlo. Se quedan sus votos y favoritos.", "It is checked that it solves the case, as when adding one. Its votes and favorites are kept."],
  "case.save": ["Guardar", "Save"],
  "case.saving": ["Guardando…", "Saving…"],
  "case.texts": ["Editar textos", "Edit texts"],
  "case.textsClose": ["Cerrar textos", "Close texts"],
  "admin.tabMessages": ["Mensajes", "Messages"],
  "admin.tabTexts": ["Textos", "Texts"],
  "admin.edited": ["Editados", "Edited"],
  "admin.editedHint": ["Algoritmos de la base de datos que has editado. Al deshacer la edición vuelven a ser como eran.", "Database algorithms you have edited. Undoing the edit brings back the original."],
  "admin.originalWas": ["Antes:", "Before:"],
  "admin.revert": ["Deshacer", "Undo"],
  "admin.confirmRevert": ["¿Volver a dejar este algoritmo como estaba?", "Put this algorithm back as it was?"],
  "admin.confirmRevertText": ["¿Volver a dejar este texto como estaba?", "Put this text back as it was?"],
  "admin.usersHint": ["Bloquear: no puede iniciar sesión y sus algoritmos dejan de verse. Borrar: se borra la cuenta con todo lo suyo.", "Block: they cannot log in and their algorithms are hidden. Delete: the account is deleted with everything in it."],
  "admin.bannedTag": ["bloqueado", "blocked"],
  "admin.ban": ["Bloquear", "Block"],
  "admin.unban": ["Desbloquear", "Unblock"],
  "admin.confirmBan": ["¿Bloquear a {name}? No podrá iniciar sesión y sus algoritmos dejarán de verse. Podrás desbloquearlo.", "Block {name}? They will not be able to log in and their algorithms will be hidden. You can unblock them."],
  "admin.confirmDeleteUser": ["¿Borrar la cuenta de {name}? Se borran también sus algoritmos, votos, favoritos y tiempos. No se puede deshacer.", "Delete {name}'s account? Their algorithms, votes, favorites and times are deleted too. This cannot be undone."],
  "admin.publish": ["Publicar cambios", "Publish changes"],
  "admin.pubPending": ["Hay cambios sin publicar", "There are unpublished changes"],
  "admin.pubUpToDate": ["La web publicada está al día", "The published site is up to date"],
  "admin.pubRunning": ["publicando… (2-3 minutos)", "publishing… (2-3 minutes)"],
  "admin.pubRunningBtn": ["Publicando…", "Publishing…"],
  "admin.pubLastOk": ["última publicación: {date} ✓", "last publish: {date} ✓"],
  "admin.pubLastFail": ["la última publicación ({date}) falló", "the last publish ({date}) failed"],
  "admin.pubNoToken": ["Para publicar desde aquí falta poner GITHUB_TOKEN en el servidor (Render).", "To publish from here, GITHUB_TOKEN must be set on the server (Render)."],
  "admin.messagesHint": ["Los mensajes del formulario de contacto (también llegan a tu correo). Bórralos cuando los hayas atendido.", "Messages from the contact form (they also reach your email). Delete them once dealt with."],
  "admin.noMessages": ["No hay mensajes.", "No messages."],
  "admin.unread": ["Sin leer", "Unread"],
  "admin.reply": ["Responder", "Reply"],
  "admin.markRead": ["Marcar como leído", "Mark as read"],
  "admin.markUnread": ["Marcar como no leído", "Mark as unread"],
  "admin.confirmDeleteMsg": ["¿Borrar este mensaje?", "Delete this message?"],
  "admin.textsHint": ["Nombre y descripción de los métodos y sus pasos, en español y en inglés. Los de cada caso se editan en su página (✎ Editar textos).", "Name and description of the methods and their steps, in Spanish and English. Each case's are edited on its page (✎ Edit texts)."],
  "admin.puzzle": ["Puzzle", "Puzzle"],
  "admin.method": ["Método", "Method"],
  "admin.step": ["Paso", "Step"],
  "admin.case": ["Caso", "Case"],
  "admin.fieldName": ["Nombre", "Name"],
  "admin.fieldDesc": ["Descripción", "Description"],
  "admin.editedTexts": ["Textos editados", "Edited texts"],
  "admin.open": ["abrir", "open"],
  "avatar.change": ["Cambiar foto de perfil", "Change profile photo"],
  "avatar.add": ["Poner foto de perfil", "Add profile photo"],
  "avatar.remove": ["Quitar foto", "Remove photo"],
  "avatar.error": ["No se pudo guardar la foto. Inténtalo de nuevo.", "Could not save the photo. Please try again."],
  "install.button": ["Instalar app", "Install app"],
  "install.ios": ["Para instalarla, pulsa el botón Compartir de Safari y después «Añadir a pantalla de inicio».", "To install it, tap Safari's Share button and then “Add to Home Screen”."],
  "lang.label": ["Idioma", "Language"],
  "loading": ["Cargando…", "Loading…"],
  "backend.waking": ["Conectando con el servidor… el inicio de sesión y favoritos estarán disponibles en unos segundos", "Connecting to the server… login and favorites will be available in a few seconds"],
  "backend.down": ["No se puede conectar con el servidor. Inténtalo de nuevo más tarde.", "Can't reach the server. Please try again later."],
  "back": ["← Volver", "← Back"],
  "allPuzzles": ["Todos los cubos", "All puzzles"],
  "meta.title": ["CubeFlowDB · Algoritmos del cubo de Rubik: CFOP, OLL, PLL, Roux", "CubeFlowDB · Rubik's Cube Algorithms: CFOP, OLL, PLL, Roux"],
  "meta.description": ["Más de 45.000 algoritmos del cubo de Rubik con visor 3D: CFOP (F2L, OLL, PLL), Roux, Petrus, ZZ, ZBLL, 1LLL, 2x2 a 5x5, Pyraminx, Megaminx, Skewb y Square-1.", "Over 45,000 Rubik's Cube algorithms with a 3D viewer: CFOP (F2L, OLL, PLL), Roux, Petrus, ZZ, ZBLL, 1LLL, 2x2 to 5x5, Pyraminx, Megaminx, Skewb and Square-1."],
  // Títulos y descripciones para los buscadores (seo.ts)
  "seo.puzzle.title": ["Algoritmos de {puzzle}: {methods} · CubeFlowDB", "{puzzle} algorithms: {methods} · CubeFlowDB"],
  "seo.puzzle.desc": ["{desc} Métodos con sus algoritmos, visor 3D y modo entrenamiento: {methods}.", "{desc} Methods with their algorithms, a 3D viewer and a trainer: {methods}."],
  "seo.method.title": ["Método {method} ({puzzle}): algoritmos de {sets} · CubeFlowDB", "{method} method ({puzzle}): {sets} algorithms · CubeFlowDB"],
  "seo.method.desc": ["{desc} Todos los casos de {sets} con sus algoritmos, visor 3D y modo entrenamiento.", "{desc} Every case of {sets} with its algorithms, a 3D viewer and a trainer."],
  "seo.set.title": ["Algoritmos de {set} ({puzzle}{method}): los {n} casos · CubeFlowDB", "{set} algorithms ({puzzle}{method}): all {n} cases · CubeFlowDB"],
  "seo.set.desc": ["Los {n} casos de {set} del método {method} para el {puzzle}, con sus algoritmos ordenados por votos, visor 3D y modo entrenamiento.", "All {n} {set} cases of the {method} method for the {puzzle}, with algorithms ranked by votes, a 3D viewer and a trainer."],
  "seo.single.desc": ["{desc} Los {n} casos con sus algoritmos ordenados por votos, visor 3D y modo entrenamiento.", "{desc} All {n} cases with algorithms ranked by votes, a 3D viewer and a trainer."],
  "seo.case.title": ["Algoritmos de {case} ({puzzle}) · CubeFlowDB", "{case} algorithms ({puzzle}) · CubeFlowDB"],
  "seo.case.desc": ["Algoritmos para el {puzzle} con visor 3D, mezcla del caso y votos de la comunidad.", "Algorithms for the {puzzle} with a 3D viewer, setup scramble and community votes."],
  "seo.train.title": ["Entrenador de algoritmos: OLL, PLL, F2L, CMLL, ZBLL… · CubeFlowDB", "Algorithm trainer: OLL, PLL, F2L, CMLL, ZBLL… · CubeFlowDB"],
  "seo.train.desc": ["Practica los casos que elijas con mezclas al azar, cronómetro y la solución en 3D. Para 2x2 a 5x5, Pyraminx, Megaminx, Skewb y Square-1.", "Practice the cases you choose with random scrambles, a timer and the 3D solution. For 2x2 to 5x5, Pyraminx, Megaminx, Skewb and Square-1."],
  "seo.timer.title": ["Cronómetro para el cubo de Rubik con mezclas · CubeFlowDB", "Rubik's Cube timer with scrambles · CubeFlowDB"],
  "seo.timer.desc": ["Cronómetro de speedcubing gratis con mezclas, medias ao5 y ao12 y +2/DNF para 2x2 a 5x5, Pyraminx, Megaminx, Skewb y Square-1.", "Free speedcubing timer with scrambles, ao5 and ao12 averages and +2/DNF for 2x2 to 5x5, Pyraminx, Megaminx, Skewb and Square-1."],
  "seo.legal.desc": ["Datos del titular, propiedad intelectual y condiciones de uso de CubeFlowDB.", "Owner details, intellectual property and terms of use of CubeFlowDB."],
  "seo.terms.desc": ["Términos y condiciones de uso de CubeFlowDB y de las cuentas de usuario.", "Terms and conditions for using CubeFlowDB and its user accounts."],
  "seo.privacy.desc": ["Qué datos trata CubeFlowDB, para qué y qué derechos tienes.", "What data CubeFlowDB handles, what for, and what rights you have."],
  "seo.contact.desc": ["Escribe a CubeFlowDB con tus dudas o sugerencias.", "Write to CubeFlowDB with your questions or suggestions."],
  "home.title": ["Elige tu cubo", "Choose your puzzle"],
  "home.sub": ["Selecciona un puzzle para aprender a resolverlo.", "Pick a puzzle to learn how to solve it."],
  "home.social": ["Redes sociales de CubeFlowDB", "CubeFlowDB on social media"],
  "puzzle.notFound": ["Cubo no encontrado.", "Puzzle not found."],
  "puzzle.pick": ["Elige un método.", "Choose a method."],
  "puzzle.soon": ["Los algoritmos de este puzzle estarán disponibles próximamente.", "Algorithms for this puzzle are coming soon."],
  "cases": ["{n} casos", "{n} cases"],
  "algs1": ["1 algoritmo", "1 algorithm"],
  "algsN": ["{n} algoritmos", "{n} algorithms"],
  "votes1": ["1 voto", "1 vote"],
  "votesN": ["{n} votos", "{n} votes"],
  "set.all": ["Todos", "All"],
  "set.search": ["Buscar caso…", "Search case…"],
  "set.yourFav": ["Tu favorito", "Your favorite"],
  "case.prev": ["‹ Anterior", "‹ Previous"],
  "case.next": ["Siguiente ›", "Next ›"],
  "case.noAlgs": ["Este caso aún no tiene algoritmos.", "This case has no algorithms yet."],
  "case.setup": ["Para crear este caso desde el cubo resuelto", "To set up this case from a solved cube"],
  "case.setupPlay": ["▶ Simular desde el cubo resuelto", "▶ Simulate from a solved cube"],
  "case.setupBack": ["Volver al algoritmo", "Back to the algorithm"],
  "case.fromSolved": ["Creando el caso desde el cubo resuelto", "Setting up the case from a solved cube"],
  "case.drag": ["Arrastra el cubo para girarlo; las letras marcan cada cara (U arriba, F delante). Amarillo arriba, verde delante.", "Drag the cube to rotate it; the letters mark each face (U on top, F in front). Yellow on top, green in front."],
  "case.drag3d": ["Arrastra el puzzle en 3D para girarlo. Al lado, el mismo estado desplegado.", "Drag the 3D puzzle to rotate it. Next to it, the same state unfolded."],
  "case.algs": ["Algoritmos", "Algorithms"],
  "case.sortBy": ["Ordenar por", "Sort by"],
  "case.sortMoves": ["Menos movimientos", "Fewest moves"],
  "case.sortVotes": ["Favoritos y votos", "Favorites and votes"],
  "case.sortedMoves": ["De menos a más movimientos; a igualdad, primero los más votados. No cuentan el giro de U previo ni los giros del cubo entero (x, y, z).", "From fewest to most moves; ties go to the most voted. The initial U turn and whole-cube rotations (x, y, z) are not counted."],
  "case.sortedVotes": ["Tu favorito primero y después los más votados; a igualdad, de más a menos usados y, al final, los que han añadido los usuarios.", "Your favorite first, then the most voted; ties go from most to least used, followed by the ones added by users."],
  "moves1": ["1 movimiento", "1 move"],
  "movesN": ["{n} movimientos", "{n} moves"],
  "case.liveLoading": ["Cargando votos y algoritmos de los usuarios…", "Loading votes and user algorithms…"],
  "case.liveWait": ["Esperando al servidor…", "Waiting for the server…"],
  "case.login": ["Inicia sesión", "Log in"],
  "case.loginRest": [" para votar, guardar tu favorito y añadir algoritmos.", " to vote, save your favorite and add algorithms."],
  "case.show": ["Ver en el cubo", "Show on the cube"],
  "case.vote": ["Votar", "Vote"],
  "case.unvote": ["Quitar voto", "Remove vote"],
  "case.fav": ["Marcar como favorito", "Mark as favorite"],
  "case.unfav": ["Quitar de favoritos", "Remove from favorites"],
  "case.add": ["Añadir un algoritmo", "Add an algorithm"],
  "case.addPlaceholder": ["Por ejemplo: R U R' U R U2 R'", "For example: R U R' U R U2 R'"],
  "case.addPlaceholderSq1": ["Por ejemplo: (1,0) / (-1,0)", "For example: (1,0) / (-1,0)"],
  "case.try": ["Probar", "Try"],
  "case.addBtn": ["Añadir", "Add"],
  "case.adding": ["Comprobando…", "Checking…"],
  "case.addHint": ["Antes de añadirlo se comprueba que resuelve el caso. El giro de U del principio se pone solo si hace falta.", "Before adding it, we check that it solves the case. The initial U turn is added automatically if needed."],
  "case.addHintOther": ["Antes de añadirlo se comprueba que hace lo mismo que los algoritmos del caso.", "Before adding it, we check that it does the same as the case's algorithms."],
  "case.addOpen": ["+ Añadir un algoritmo a este caso", "+ Add an algorithm to this case"],
  "case.cancel": ["Cancelar", "Cancel"],
  "case.more": ["Mostrar más ({n})", "Show more ({n})"],
  "case.less": ["Mostrar menos", "Show less"],
  "case.trying": ["Probando tu algoritmo", "Trying your algorithm"],
  "case.stopTrying": ["Quitar", "Clear"],
  "case.byYou": ["Añadido por ti", "Added by you"],
  "case.byUser": ["Añadido por un usuario", "Added by a user"],
  "case.delete": ["Borrar tu algoritmo", "Delete your algorithm"],
  "case.confirmDelete": ["¿Borrar este algoritmo? También se quitan sus votos.", "Delete this algorithm? Its votes are removed too."],
  "fav.title": ["Mis favoritos", "My favorites"],
  "fav.pdf": ["⬇ Descargar PDF", "⬇ Download PDF"],
  "fav.pdfBusy": ["Creando PDF…", "Creating PDF…"],
  "fav.pdfError": ["No se pudo crear el PDF", "Could not create the PDF"],
  "fav.loginRest": [" para guardar tu algoritmo favorito de cada caso.", " to save your favorite algorithm for each case."],
  "fav.empty": ["Aún no tienes favoritos. Pulsa ☆ junto a un algoritmo para guardarlo.", "You have no favorites yet. Tap ☆ next to an algorithm to save it."],
  "login.title": ["Iniciar sesión", "Log in"],
  "login.submit": ["Entrar", "Log in"],
  "login.toRegister": ["¿No tienes cuenta? Regístrate", "No account? Sign up"],
  "register.title": ["Crear cuenta", "Create account"],
  "register.submit": ["Registrarme", "Sign up"],
  "register.toLogin": ["Ya tengo cuenta", "I already have an account"],
  "register.accept": ["Al crear una cuenta aceptas los ", "By creating an account you accept the "],
  "register.and": [" y la ", " and the "],
  "legal.termsLink": ["términos y condiciones", "terms and conditions"],
  "legal.privacyLink": ["política de privacidad", "privacy policy"],
  "footer.label": ["Información legal y contacto", "Legal information and contact"],
  "footer.legal": ["Aviso legal", "Legal notice"],
  "footer.terms": ["Términos y condiciones", "Terms and conditions"],
  "footer.privacy": ["Política de privacidad", "Privacy policy"],
  "footer.contact": ["Contacto", "Contact"],
  "footer.rights": ["Todos los derechos reservados", "All rights reserved"],
  "contact.title": ["Contacto", "Contact"],
  "contact.intro": ["¿Tienes una consulta, has encontrado un error o quieres sugerir algo? Escríbenos y te responderemos por correo.", "Do you have a question, found a mistake or want to suggest something? Write to us and we will reply by email."],
  "contact.name": ["Nombre", "Name"],
  "contact.email": ["Correo electrónico", "Email"],
  "contact.message": ["Tu consulta o sugerencia", "Your question or suggestion"],
  "contact.accept": ["He leído y acepto la ", "I have read and accept the "],
  "contact.send": ["Enviar", "Send"],
  "contact.sending": ["Enviando…", "Sending…"],
  "contact.sent": ["¡Gracias! Hemos recibido tu mensaje y te responderemos lo antes posible.", "Thank you! We have received your message and will reply as soon as possible."],
  "contact.another": ["Enviar otro mensaje", "Send another message"],
  "contact.error": ["No se pudo enviar el mensaje. Inténtalo de nuevo o escribe directamente a {email}.", "The message could not be sent. Try again or write directly to {email}."],
  "contact.note": ["El mensaje se envía a {email} a través de FormSubmit.", "The message is sent to {email} through FormSubmit."],
  "form.name": ["Nombre", "Name"],
  "form.email": ["Email", "Email"],
  "form.password": ["Contraseña (mín. 8)", "Password (min. 8)"],
  "error": ["Error", "Error"],
  "viewer.start": ["Al principio", "To start"],
  "viewer.back": ["Atrás", "Back"],
  "viewer.fwd": ["Adelante", "Forward"],
  "viewer.end": ["Al final", "To end"],
  "viewer.play": ["▶ Reproducir", "▶ Play"],
  "viewer.pause": ["⏸ Pausa", "⏸ Pause"],
  "viewer.speed": ["Velocidad", "Speed"],
  "viewer.mirrors": ["Caras ocultas", "Hidden faces"],
  "viewer.mirrorsHint": ["Ver reflejadas fuera del cubo las caras de la izquierda, de atrás y de abajo", "Show the left, back and bottom faces reflected outside the cube"],
  "viewer.half": ["0,5×", "0.5×"],
  "pdf.title": ["CubeFlowDB · Mis algoritmos favoritos", "CubeFlowDB · My favorite algorithms"],
  "pdf.file": ["cubeflow-favoritos.pdf", "cubeflow-favorites.pdf"],
  "pdf.diagramError": ["No se pudo dibujar un diagrama", "Could not draw a diagram"],
} satisfies Record<string, [string, string]>;

export type Key = keyof typeof UI;
export type TFn = (key: Key, vars?: Record<string, string | number>) => string;

// Textos de la base de datos (puzzles, métodos, pasos, grupos, casos y errores del servidor)
const DATA_EN: Record<string, string> = {
  // Puzzles
  "El cubo de bolsillo, con 2 capas.": "The pocket cube, with 2 layers.",
  "El cubo de Rubik clásico.": "The classic Rubik's Cube.",
  "Cubo Revenge, con paridades.": "Rubik's Revenge, with parities.",
  "Professor's Cube, con centros móviles.": "Professor's Cube, with movable centers.",
  "Tetraedro de cuatro caras.": "Four-faced tetrahedron.",
  "Dodecaedro de doce caras.": "Twelve-faced dodecahedron.",
  "Cubo con giros en diagonal.": "A cube that turns on its diagonals.",
  "El cubo que cambia de forma.": "The shape-shifting cube.",
  // Métodos
  "Principiantes": "Beginner",
  "Paridades": "Parities",
  "Cara de abajo, OLL y PBL. El método más usado para empezar en 2x2 a velocidad.":
    "Bottom face, OLL and PBL. The most popular method to start speedsolving the 2x2.",
  "Primera capa y después toda la última capa en un algoritmo.":
    "First layer, then the whole last layer in one algorithm.",
  "Resuelve el cubo desde una cara con las esquinas de abajo adyacentes intercambiadas.":
    "Solves the cube from one face with two adjacent bottom corners swapped.",
  "Resuelve el cubo desde una cara con las esquinas de abajo diagonales intercambiadas.":
    "Solves the cube from one face with two diagonal bottom corners swapped.",
  "El método por capas para aprender a resolver el cubo.": "The layer-by-layer method to learn how to solve the cube.",
  "Cross, F2L, OLL y PLL. El método más usado en speedcubing.": "Cross, F2L, OLL and PLL. The most popular speedcubing method.",
  "Toda la última capa en un paso (3.915 casos).": "The whole last layer in one step (3,915 cases).",
  "Paridad de OLL (3 casos) y de PLL (22 casos) en el 4x4 (método de reducción).":
    "OLL parity (3 cases) and PLL parity (22 cases) on the 4x4 (reduction method).",
  "Algoritmos de paridad de aristas en el 5x5 (método de reducción).": "Edge parity algorithms for the 5x5 (reduction method).",
  "El método por capas para aprender a resolver el 2x2.": "The layer-by-layer method to learn how to solve the 2x2.",
  "Por reducción: centros, aristas y después como un 3x3.": "Reduction: centers, edges and then like a 3x3.",
  // Pasos
  "Método principiante": "Beginner method",
  "Resuelve el 2x2 en tres pasos: primera capa, cara amarilla y esquinas amarillas.":
    "Solve the 2x2 in three steps: first layer, yellow face and yellow corners.",
  "Haz los centros, empareja las aristas y resuelve el cubo como un 3x3 con el método principiante. Al final pueden salir las paridades de OLL y de PLL.":
    "Build the centers, pair the edges and solve the cube like a 3x3 with the beginner method. At the end you may get the OLL and PLL parities.",
  "Haz los centros, empareja las aristas y resuelve el cubo como un 3x3 con el método principiante. Al emparejar las dos últimas aristas puede salir una paridad.":
    "Build the centers, pair the edges and solve the cube like a 3x3 with the beginner method. A parity may show up when pairing the last two edges.",
  "Paridades del 5x5": "5x5 parities",
  "Con la cara de abajo hecha, orienta la de arriba. 7 casos (los mismos que el OCLL del 3x3).":
    "With the bottom face done, orient the top face. 7 cases (the same as the 3x3 OCLL).",
  "Permuta las dos capas a la vez. 8 casos: esquinas adyacentes (Adj) o diagonales (Diag) arriba / abajo.":
    "Permute both layers at once. 8 cases: adjacent (Adj) or diagonal (Diag) corners on top / bottom.",
  "Con la primera capa resuelta, resuelve toda la capa de arriba de una vez. 42 casos.":
    "With the first layer solved, solve the whole top layer at once. 42 cases.",
  "Como CLL, pero con dos esquinas adyacentes de la capa de abajo intercambiadas (la barra queda detrás). 43 casos.":
    "Like CLL, but with two adjacent bottom-layer corners swapped (the bar goes at the back). 43 cases.",
  "Como CLL, pero con dos esquinas diagonales de la capa de abajo intercambiadas. 43 casos.":
    "Like CLL, but with two diagonal bottom-layer corners swapped. 43 cases.",
  "Resuelve el cubo capa a capa con pocos algoritmos: cruz, primera capa y segunda capa. La última capa va en cuatro pasos: cruz amarilla, ordenar las aristas, ordenar las esquinas y orientarlas.":
    "Solve the cube layer by layer with few algorithms: cross, first layer and second layer. The last layer takes four steps: yellow cross, placing the edges, placing the corners and orienting them.",
  "La cruz es intuitiva: no se memoriza, se planifica durante la inspección. Estos son los casos básicos para llevar cada arista a la cara de abajo. Objetivo: resolverla en 8 movimientos o menos sin mirar el cubo.":
    "The cross is intuitive: you don't memorize it, you plan it during inspection. These are the basic cases for bringing each edge to the bottom face. Goal: solve it in 8 moves or fewer without looking at the cube.",
  "First Two Layers: empareja cada esquina con su arista y colócalas juntas. 41 casos.":
    "First Two Layers: pair each corner with its edge and insert them together. 41 cases.",
  "Orientation of the Last Layer: deja la cara superior de un solo color. 57 casos.":
    "Orientation of the Last Layer: make the top face a single color. 57 cases.",
  "Permutation of the Last Layer: coloca las piezas de la última capa. 21 casos.":
    "Permutation of the Last Layer: put the last-layer pieces in place. 21 cases.",
  "Resuelve la última capa de una vez cuando las aristas ya están orientadas (tras ZBLS o VLS). 472 casos en 7 grupos según las esquinas.":
    "Solves the last layer at once when the edges are already oriented (after ZBLS or VLS). 472 cases in 7 groups by corner case.",
  "One-Look Last Layer: cualquier última capa en un solo algoritmo. Agrupado por caso de OLL.":
    "One-Look Last Layer: any last layer in a single algorithm. Grouped by OLL case.",
  "Una arista doble aparece girada al orientar la última capa. 3 casos según cómo se vea la cara de arriba.":
    "A double edge shows up flipped when orienting the last layer. 3 cases depending on how the top face looks.",
  "La última capa tiene una permutación imposible en un 3x3. 22 casos: la paridad sola o combinada con un PLL.":
    "The last layer has a permutation that is impossible on a 3x3. 22 cases: parity alone or combined with a PLL.",
  "Paridad al emparejar las dos últimas aristas (L2E).": "Parity when pairing the last two edges (L2E).",
  // Métodos y pasos de Pyraminx, Skewb, Megaminx y Square-1
  "El método por capas para aprender a resolver el Pyraminx.": "The layer-by-layer method to learn how to solve the Pyraminx.",
  "El método por capas para aprender a resolver el Skewb.": "The layer-by-layer method to learn how to solve the Skewb.",
  "El método por capas para aprender a resolver el Megaminx.": "The layer-by-layer method to learn how to solve the Megaminx.",
  "El método por capas para aprender a resolver el Square-1.": "The layer-by-layer method to learn how to solve the Square-1.",
  "Primero gira las puntas y junta los centros (es intuitivo). Después coloca las aristas de la cara de abajo y termina con la última capa.":
    "First turn the tips and match the centers (this part is intuitive). Then place the bottom-face edges and finish with the last layer.",
  "Haz la primera capa (el centro y sus cuatro esquinas) de forma intuitiva. Después coloca las esquinas de arriba y, por último, los centros.":
    "Build the first layer (the center and its four corners) intuitively. Then place the top corners and, finally, the centers.",
  "Las primeras capas se hacen de forma intuitiva, como en el 3x3. La última capa va en cuatro pasos: estrella amarilla, aristas, colocar las esquinas y orientarlas.":
    "The first layers are solved intuitively, like on the 3x3. The last layer takes four steps: yellow star, edges, placing the corners and orienting them.",
  "Primero devuelve el puzzle a forma de cubo. Luego lleva cada pieza a su capa, coloca esquinas y aristas y, si hace falta, arregla la paridad.":
    "First bring the puzzle back to cube shape. Then move each piece to its layer, place the corners and edges and, if needed, fix the parity.",
  // Grupos
  "Primera capa": "First layer",
  "Centros": "Centers",
  "Orientadas": "Oriented",
  "Cruz blanca": "White cross",
  "Esquinas blancas": "White corners",
  "Segunda capa": "Second layer",
  "Cruz amarilla": "Yellow cross",
  "Cara amarilla": "Yellow face",
  "Esquinas amarillas": "Yellow corners",
  "Ordenar aristas": "Place the edges",
  "Ordenar esquinas": "Place the corners",
  "Cruz": "Cross",
  "Esquina y arista arriba": "Corner and edge on top",
  "Esquina en el hueco, arista arriba": "Corner in slot, edge on top",
  "Esquina arriba, arista en el hueco": "Corner on top, edge in slot",
  "Esquina y arista en el hueco": "Corner and edge in slot",
  "Punto": "Dot",
  "Cuadrado": "Square",
  "Rayo": "Lightning bolt",
  "Pez": "Fish",
  "Forma de C": "C shape",
  "Esquinas orientadas": "Corners oriented",
  "Forma de P": "P shape",
  "Forma de T": "T shape",
  "Forma de W": "W shape",
  "Forma de L": "L shape",
  "Línea": "Line",
  "Permutación de esquinas": "Corner permutation",
  "Permutación de aristas": "Edge permutation",
  "Intercambio de esquinas adyacentes": "Adjacent corner swap",
  "Permutación G": "G permutation",
  "Intercambio de esquinas diagonales": "Diagonal corner swap",
  "Esquinas resueltas": "Corners solved",
  "Esquinas adyacentes": "Adjacent corners",
  "Esquinas diagonales": "Diagonal corners",
  "Aristas": "Edges",
  "Última capa": "Last layer",
  "Esquinas de arriba": "Top corners",
  "Estrella amarilla": "Yellow star",
  "Colocar esquinas": "Place the corners",
  "Orientar esquinas": "Orient the corners",
  "Forma de cubo": "Cube shape",
  "Orientación": "Orientation",
  "Permutación": "Permutation",
  "Paridad": "Parity",
  // Casos
  "Arista arriba, blanco hacia arriba": "Edge on top, white facing up",
  "Arista arriba, blanco hacia delante": "Edge on top, white facing front",
  "Arista en capa media (derecha)": "Edge in middle layer (right)",
  "Arista en capa media (izquierda)": "Edge in middle layer (left)",
  "Arista abajo, girada": "Edge on bottom, flipped",
  "Blanco a la derecha": "White on the right",
  "Blanco delante": "White in front",
  "Blanco arriba": "White on top",
  "Esquina abajo mal colocada": "Corner misplaced in bottom layer",
  "Arista hacia la derecha": "Edge to the right",
  "Arista hacia la izquierda": "Edge to the left",
  "Arista colocada pero girada": "Edge placed but flipped",
  "Coincide una arista (antihorario)": "One edge matches (counterclockwise)",
  "Coincide una arista (horario)": "One edge matches (clockwise)",
  "No coincide ninguna arista": "No edge matches",
  "Coincide una esquina (antihorario)": "One corner matches (counterclockwise)",
  "Coincide una esquina (horario)": "One corner matches (clockwise)",
  "No coincide ninguna esquina": "No corner matches",
  "Cuatro esquinas": "Four corners",
  "Faros en un lado": "Headlights on one side",
  "Esquinas en diagonal": "Diagonal corners",
  "Tres aristas (horario)": "Three edges (clockwise)",
  "Tres aristas (antihorario)": "Three edges (counterclockwise)",
  "Básico": "Basic",
  "Puro": "Pure",
  "Arista de atrás": "Back edge",
  "Paridad pura": "Pure parity",
  "Paridad de L2E: pieza girada": "L2E parity: flipped piece",
  "Paridad de L2E: piezas intercambiadas": "L2E parity: swapped pieces",
  "Barra de dos piezas": "Two-piece bar",
  "Barra de tres piezas": "Three-piece bar",
  "Falta la pieza de arriba": "Top piece missing",
  "Falta la pieza de abajo": "Bottom piece missing",
  "Últimas dos aristas": "Last two edges",
  "Paridad de OLL": "OLL parity",
  "Paridad de PLL": "PLL parity",
  "Dos aristas giradas": "Two flipped edges",
  "Tres aristas y dos giradas (horario)": "Three edges, two flipped (clockwise)",
  "Tres aristas y dos giradas (antihorario)": "Three edges, two flipped (counterclockwise)",
  "Ninguna esquina amarilla arriba": "No yellow corner on top",
  "Dos esquinas amarillas arriba": "Two yellow corners on top",
  "Tres centros (horario)": "Three centers (clockwise)",
  "Tres centros (antihorario)": "Three centers (counterclockwise)",
  "Tres centros con el de arriba": "Three centers including the top one",
  "Dos parejas enfrentadas (H)": "Two opposite pairs (H)",
  "Dos parejas contiguas (Z)": "Two adjacent pairs (Z)",
  "Dos aristas juntas": "Two adjacent edges",
  "Dos aristas separadas": "Two separated edges",
  "Cuatro aristas": "Four edges",
  "Cinco aristas": "Five edges",
  "Tres esquinas (horario)": "Three corners (clockwise)",
  "Tres esquinas (antihorario)": "Three corners (counterclockwise)",
  "Dos esquinas juntas": "Two adjacent corners",
  "Dos esquinas separadas": "Two separated corners",
  "Tres esquinas": "Three corners",
  "Capa del medio": "Middle layer",
  "Esquinas a su capa": "Corners to their layer",
  "Aristas a su capa": "Edges to their layer",
  "Dos esquinas de abajo": "Two bottom corners",
  "Aristas cruzadas": "Crossed edges",
  // Descripciones de casos
  "Arista blanca a su sitio en la cara de abajo (blanco abajo, amarillo arriba).":
    "Bring the white edge to its place on the bottom face (white on bottom, yellow on top).",
  "Coloca cada esquina blanca en su hueco de la capa inferior.": "Place each white corner in its slot in the bottom layer.",
  "Inserta las aristas de la capa media.": "Insert the middle-layer edges.",
  "Coloca las esquinas en su sitio.": "Put the corners in place.",
  "Pon la línea en horizontal (girando la capa U) y haz el algoritmo: sale la cruz.":
    "Turn the U layer so the line is horizontal and do the algorithm: you get the cross.",
  "Gira la capa U hasta que la L quede atrás a la izquierda y haz el algoritmo: sale la línea en horizontal.":
    "Turn the U layer until the L is at the back left and do the algorithm: you get a horizontal line.",
  "Haz el algoritmo con la capa U en cualquier posición: sale la L.":
    "Do the algorithm with the U layer in any position: you get the L.",
  "Gira la capa U hasta que coincida una sola arista con su centro (si coinciden dos juntas, sigue girando) y ponla delante girando el cubo entero. Haz el algoritmo hasta que coincidan todas: si las otras tres tienen que moverse en sentido antihorario (visto desde arriba), basta con una vez.":
    "Turn the U layer until exactly one edge matches its center (if two adjacent ones match, keep turning) and put it in front by rotating the whole cube. Do the algorithm until they all match: if the other three must move counterclockwise (seen from above), once is enough.",
  "Con la arista que coincide delante, si las otras tres tienen que moverse en sentido horario (visto desde arriba), hay que hacer el algoritmo dos veces.":
    "With the matching edge in front, if the other three must move clockwise (seen from above), you have to do the algorithm twice.",
  "Si girando la capa U nunca coincide una sola arista (solo coinciden dos enfrentadas o ninguna), déjala sin ninguna que coincida y haz el algoritmo una vez: ahora coincidirá una.":
    "If turning the U layer never makes exactly one edge match (only two opposite ones or none), leave it with none matching and do the algorithm once: now one will match.",
  "Busca la esquina que ya está en su sitio (tiene los colores de sus tres caras, aunque esté girada) y ponla delante a la derecha girando el cubo entero. Haz el algoritmo hasta que estén todas en su sitio: si las otras tres tienen que moverse en sentido antihorario (visto desde arriba), basta con una vez.":
    "Find the corner that is already in place (it has the colors of its three faces, even if it is twisted) and put it at the front right by rotating the whole cube. Do the algorithm until they are all in place: if the other three must move counterclockwise (seen from above), once is enough.",
  "Con la esquina que coincide delante a la derecha, si las otras tres tienen que moverse en sentido horario (visto desde arriba), hay que hacer el algoritmo dos veces.":
    "With the matching corner at the front right, if the other three must move clockwise (seen from above), you have to do the algorithm twice.",
  "Si no hay ninguna esquina en su sitio, haz el algoritmo una vez desde cualquier lado: ahora coincidirá una.":
    "If no corner is in place, do the algorithm once from any side: now one will match.",
  "Dos esquinas contiguas giradas. Pon una delante a la derecha y repite R' D' R D hasta que su amarillo quede arriba (dos o cuatro veces); las capas de abajo se desordenan, pero no pasa nada. Gira solo la capa U para traer la otra a ese sitio y repite. Al terminar, las capas de abajo vuelven a quedar bien: gira U para colocar la de arriba.":
    "Two adjacent corners are twisted. Put one at the front right and repeat R' D' R D until its yellow faces up (two or four times); the bottom layers get scrambled, but that's fine. Turn only the U layer to bring the other one to that spot and repeat. When you finish, the bottom layers are solved again: turn U to align the top one.",
  "Dos esquinas no contiguas giradas. Con cada una delante a la derecha, repite R' D' R D hasta que su amarillo quede arriba; entre una y otra gira solo la capa U, nunca el cubo entero.":
    "Two non-adjacent corners are twisted. With each one at the front right, repeat R' D' R D until its yellow faces up; in between, turn only the U layer, never the whole cube.",
  "Tres esquinas giradas. Con cada una delante a la derecha, repite R' D' R D hasta que su amarillo quede arriba; entre una y otra gira solo la capa U, nunca el cubo entero.":
    "Three corners are twisted. With each one at the front right, repeat R' D' R D until its yellow faces up; in between, turn only the U layer, never the whole cube.",
  "Las cuatro esquinas giradas. Con cada una delante a la derecha, repite R' D' R D hasta que su amarillo quede arriba; entre una y otra gira solo la capa U, nunca el cubo entero.":
    "All four corners are twisted. With each one at the front right, repeat R' D' R D until its yellow faces up; in between, turn only the U layer, never the whole cube.",
  "La arista de delante girada y las esquinas de delante giradas: es el caso que resuelve el algoritmo de paridad más conocido.":
    "Front edge flipped and front corners twisted: the case solved by the best-known parity algorithm.",
  "Solo la arista de delante girada; el resto de la última capa está orientado.":
    "Only the front edge is flipped; the rest of the last layer is oriented.",
  "La arista de atrás girada y las esquinas de delante giradas.": "Back edge flipped and front corners twisted.",
  "Solo hay dos aristas intercambiadas: se resuelve únicamente con el algoritmo de paridad.":
    "Only two edges are swapped: it is solved with the parity algorithm alone.",
  "Al emparejar las dos últimas aristas, una pieza exterior queda girada.":
    "When pairing the last two edges, one outer piece is left flipped.",
  "Dos piezas exteriores de aristas opuestas intercambiadas.": "Two outer pieces of opposite edges are swapped.",
  "Deja la cara de arriba toda amarilla.": "Make the top face all yellow.",
  "Para terminar un centro: pon la barra que falta en la cara de arriba, en el lado contrario al hueco, y métela.":
    "To finish a center: put the missing bar on the top face, on the side opposite the gap, and insert it.",
  "La arista se forma a la izquierda: la pieza de abajo ya está y la que falta está abajo a la derecha, con el mismo color hacia delante.":
    "The edge is built on the left: the bottom piece is already there and the missing one is at the bottom right, with the same color facing front.",
  "La arista se forma a la izquierda: la pieza de arriba ya está y la que falta está arriba a la derecha, con el mismo color hacia delante.":
    "The edge is built on the left: the top piece is already there and the missing one is at the top right, with the same color facing front.",
  "La arista se forma a la izquierda: la pieza central y la de abajo ya están y la que falta está abajo a la derecha, con el mismo color hacia delante.":
    "The edge is built on the left: the middle and bottom pieces are already there and the missing one is at the bottom right, with the same color facing front.",
  "La arista se forma a la izquierda: la pieza de arriba y la central ya están y la que falta está arriba a la derecha, con el mismo color hacia delante.":
    "The edge is built on the left: the top and middle pieces are already there and the missing one is at the top right, with the same color facing front.",
  "Las dos últimas aristas, delante a la izquierda y a la derecha: las dos piezas de arriba son de una arista y las dos de abajo, de la otra.":
    "The last two edges, front-left and front-right: the two top pieces belong to one edge and the two bottom pieces to the other.",
  "Al hacer la cruz amarilla queda una sola arista girada, algo imposible en un 3x3. Ponla delante y haz el algoritmo: también cambia las esquinas, que se arreglan después.":
    "When making the yellow cross, a single edge is left flipped, which is impossible on a 3x3. Put it in front and do the algorithm: it also changes the corners, which you fix afterwards.",
  "Al final quedan dos aristas intercambiadas, algo imposible en un 3x3. Ponlas delante y detrás y haz el algoritmo.":
    "At the end two edges are left swapped, which is impossible on a 3x3. Put them at the front and back and do the algorithm.",
  "esquinas adyacentes": "adjacent corners",
  "esquinas diagonales": "diagonal corners",
  "resuelta": "solved",
  "Coloca las aristas de la cara de abajo desde la capa de arriba.": "Place the bottom-face edges from the top layer.",
  "Las tres aristas de arriba tienen que moverse en sentido horario (visto desde arriba).":
    "The three top edges must move clockwise (seen from above).",
  "Las tres aristas de arriba tienen que moverse en sentido antihorario (visto desde arriba).":
    "The three top edges must move counterclockwise (seen from above).",
  "Las aristas están en su sitio, pero dos están giradas.": "The edges are in place, but two of them are flipped.",
  "Las aristas de arriba tienen que moverse en sentido horario y dos de ellas están giradas.":
    "The top edges must move clockwise and two of them are flipped.",
  "Las aristas de arriba tienen que moverse en sentido antihorario y dos de ellas están giradas.":
    "The top edges must move counterclockwise and two of them are flipped.",
  "Con la primera capa hecha, coloca las cuatro esquinas de arriba (los centros dan igual).":
    "With the first layer done, place the four top corners (the centers don't matter yet).",
  "Tres centros de los lados tienen que moverse en sentido horario (visto desde arriba).":
    "Three side centers must move clockwise (seen from above).",
  "Tres centros de los lados tienen que moverse en sentido antihorario (visto desde arriba).":
    "Three side centers must move counterclockwise (seen from above).",
  "El centro de arriba y los de delante y detrás están cambiados entre sí.":
    "The top, front and back centers are swapped among themselves.",
  "Los centros de los lados están cambiados con el de enfrente.": "Each side center is swapped with the opposite one.",
  "Los centros de los lados están cambiados por parejas con el de al lado.":
    "The side centers are swapped in pairs with their neighbors.",
  "Dos aristas no contiguas sin orientar.": "Two non-adjacent edges are not oriented.",
  "Dos aristas contiguas sin orientar.": "Two adjacent edges are not oriented.",
  "Cuatro aristas sin orientar: se hace en dos pasos.": "Four edges are not oriented: it takes two steps.",
  "Tres aristas tienen que moverse en sentido horario (visto desde arriba).":
    "Three edges must move clockwise (seen from above).",
  "Tres aristas tienen que moverse en sentido antihorario (visto desde arriba).":
    "Three edges must move counterclockwise (seen from above).",
  "Las cinco aristas están fuera de su sitio.": "All five edges are out of place.",
  "Tres esquinas tienen que moverse en sentido horario (visto desde arriba).":
    "Three corners must move clockwise (seen from above).",
  "Tres esquinas tienen que moverse en sentido antihorario (visto desde arriba).":
    "Three corners must move counterclockwise (seen from above).",
  "Dos esquinas contiguas giradas.": "Two adjacent corners are twisted.",
  "Dos esquinas no contiguas giradas.": "Two non-adjacent corners are twisted.",
  "Tres esquinas giradas.": "Three corners are twisted.",
  "Arriba y abajo ya tienen forma de cubo, pero la capa del medio no está cuadrada.":
    "Top and bottom are already cube-shaped, but the middle layer is not square.",
  "Una esquina blanca arriba y una amarilla abajo, las dos delante a la derecha: el algoritmo las cambia de capa (y también una arista, que se arregla en el paso siguiente).":
    "A white corner on top and a yellow one on the bottom, both at the front right: the algorithm swaps their layers (and also an edge, fixed in the next step).",
  "Una arista amarilla abajo y una blanca arriba: ponlas a la derecha (arriba y abajo) y cámbialas.":
    "A yellow edge on the bottom and a white one on top: put them on the right (top and bottom) and swap them.",
  "Las dos esquinas de abajo de delante están cambiadas (también la arista de delante con la de la izquierda, que se arreglan después).":
    "The two front bottom corners are swapped (as are the front and left edges, which are fixed later).",
  "Cambia la arista de la derecha con la de atrás, arriba y abajo a la vez.":
    "Swaps the right edge with the back one, on top and bottom at the same time.",
  "Solo quedan dos aristas cambiadas: es la paridad del Square-1. Después, vuelve a permutar las aristas.":
    "Only two edges are left swapped: this is the Square-1 parity. Afterwards, permute the edges again.",
  // Roux y Petrus
  "Última pareja": "Last pair",
  "Pareja delantera": "Front pair",
  "Falta la pareja de delante: la esquina está en UFL y la arista en UL.": "The front pair is missing: the corner is at UFL and the edge at UL.",
  "Pareja trasera": "Back pair",
  "Falta la pareja de atrás: la esquina está en UBL y la arista en UL.": "The back pair is missing: the corner is at UBL and the edge at UL.",
  "Esquina girada en su sitio": "Corner twisted in place",
  "La esquina está en su sitio pero girada y la arista en UL: se saca la esquina, se empareja y se vuelve a meter.": "The corner is in place but twisted and the edge is at UL: take the corner out, pair it up and insert it again.",
  "Pareja separada": "Split pair",
  "La esquina está en UBR y la arista en UF: primero se emparejan arriba y después se mete la pareja.": "The corner is at UBR and the edge at UF: pair them up on top first and then insert the pair.",
  "Primer bloque": "First block",
  "Bloque de 1x2x3 en la izquierda: la arista DL, el centro L y las dos parejas de esquina y arista. Es intuitivo; estos ejemplos muestran la última pareja.": "1x2x3 block on the left: the DL edge, the L center and the two corner-edge pairs. It is intuitive; these examples show the last pair.",
  "Arista detrás": "Edge at the back",
  "La esquina está en UFR y la arista en UB.": "The corner is at UFR and the edge at UB.",
  "Arista a la derecha": "Edge on the right",
  "La esquina está en UFR y la arista en UR.": "The corner is at UFR and the edge at UR.",
  "Falta la pareja de atrás: la esquina está en UBR y la arista en UR.": "The back pair is missing: the corner is at UBR and the edge at UR.",
  "La esquina está en su sitio pero girada y la arista en UR.": "The corner is in place but twisted and the edge is at UR.",
  "La esquina está en UBL y la arista en UF: primero se emparejan arriba y después se mete la pareja.": "The corner is at UBL and the edge at UF: pair them up on top first and then insert the pair.",
  "Segundo bloque": "Second block",
  "Bloque de 1x2x3 en la derecha sin romper el primero, solo con R, r, M y U. Ejemplos de la última pareja.": "1x2x3 block on the right without breaking the first one, using only R, r, M and U. Examples of the last pair.",
  "Las esquinas ya están bien colocadas entre sí: solo hay que orientarlas.": "The corners are already permuted relative to each other: they only need to be oriented.",
  "Hay que cambiar las dos esquinas de delante.": "The two front corners must be swapped.",
  "Hay que cambiar las dos esquinas de la derecha.": "The two right corners must be swapped.",
  "Hay que cambiar las dos esquinas de detrás.": "The two back corners must be swapped.",
  "Hay que cambiar las dos esquinas de la izquierda.": "The two left corners must be swapped.",
  "Hay que cambiar dos esquinas en diagonal.": "Two diagonal corners must be swapped.",
  "Con los dos bloques hechos, coloca y orienta las esquinas de arriba sin romperlos (el slice M puede quedar desordenado). 42 casos.": "With both blocks done, permutes and orients the top corners without breaking them (the M slice may stay scrambled). 42 cases.",
  "4a · Orientar aristas": "4a · Orient edges",
  "4b · Aristas UL y UR": "4b · UL and UR edges",
  "4c · Slice M": "4c · M slice",
  "Flecha": "Arrow",
  "Aristas mal orientadas: UF, UL, UR y DF.": "Misoriented edges: UF, UL, UR and DF.",
  "Cuatro arriba": "Four on top",
  "Aristas mal orientadas: UF, UB, UL y UR.": "Misoriented edges: UF, UB, UL and UR.",
  "Dos arriba y dos abajo": "Two on top and two on the bottom",
  "Aristas mal orientadas: UL, UR, DF y DB.": "Misoriented edges: UL, UR, DF and DB.",
  "Dos juntas arriba": "Two adjacent on top",
  "Aristas mal orientadas: UF y UR.": "Misoriented edges: UF and UR.",
  "Dos enfrentadas arriba": "Two opposite on top",
  "Aristas mal orientadas: UL y UR.": "Misoriented edges: UL and UR.",
  "Una arriba y una abajo": "One on top and one on the bottom",
  "Aristas mal orientadas: UR y DF.": "Misoriented edges: UR and DF.",
  "Seis": "Six",
  "Aristas mal orientadas: UF, UB, UL, UR, DF y DB.": "Misoriented edges: UF, UB, UL, UR, DF and DB.",
  "La arista UL está en DF y la UR en DB.": "The UL edge is at DF and the UR edge at DB.",
  "Las dos abajo": "Both on the bottom",
  "La arista UL está en UB y la UR en UF.": "The UL edge is at UB and the UR edge at UF.",
  "Las dos arriba": "Both on top",
  "La arista UL está en UR y la UR en UL.": "The UL edge is at UR and the UR edge at UL.",
  "Cambiadas": "Swapped",
  "La arista UL ya está en su sitio y la UR está en DB.": "The UL edge is already solved and the UR edge is at DB.",
  "Una ya en su sitio": "One already solved",
  "La arista UL está en UF y la UR en DB.": "The UL edge is at UF and the UR edge at DB.",
  "Una arriba y otra abajo": "One on top and one on the bottom",
  "Arriba y abajo cambiadas": "Top and bottom swapped",
  "Hay que cambiar UF con DF y UB con DB.": "UF must be swapped with DF and UB with DB.",
  "Delante y detrás cambiadas": "Front and back swapped",
  "Hay que cambiar UF con UB y DF con DB.": "UF must be swapped with UB and DF with DB.",
  "En diagonal": "Diagonal",
  "Hay que cambiar UF con DB y UB con DF.": "UF must be swapped with DB and UB with DF.",
  "Ciclo de tres arriba": "Three-cycle on top",
  "La arista de UF va a UB, la de UB a DF y la de DF a UF.": "The UF edge goes to UB, the UB edge to DF and the DF edge to UF.",
  "Ciclo de tres abajo": "Three-cycle on the bottom",
  "La arista de UF va a DF, la de DF a DB y la de DB a UF.": "The UF edge goes to DF, the DF edge to DB and the DB edge to UF.",
  "Las seis últimas aristas (UF, UB, UL, UR, DF y DB) solo con M y U: orientarlas, colocar UL y UR, y terminar el slice M. Ejemplos de cada paso.": "Last six edges (UF, UB, UL, UR, DF and DB) with only M and U: orient them, place UL and UR, and finish the M slice. Examples of each step.",
  "Última pieza": "Last piece",
  "Pareja hecha arriba": "Pair made on top",
  "La esquina DBL y la arista BL ya están juntas arriba (en UBR y UB).": "The DBL corner and the BL edge are already paired on top (at UBR and UB).",
  "Arista BL arriba": "BL edge on top",
  "Solo falta la arista BL, que está en UB.": "Only the BL edge is missing; it is at UB.",
  "Arista DL en el medio": "DL edge in the middle",
  "Solo falta la arista DL, que está en FL.": "Only the DL edge is missing; it is at FL.",
  "Arista DB abajo": "DB edge on the bottom",
  "Solo falta la arista DB, que está en DR.": "Only the DB edge is missing; it is at DR.",
  "Bloque 2x2x2": "2x2x2 block",
  "Bloque de 2x2x2 en la esquina de abajo, a la izquierda y atrás. Es intuitivo; ejemplos de la última pieza.": "2x2x2 block in the down-left-back corner. It is intuitive; examples of the last piece.",
  "Ampliación": "Extension",
  "Falta un giro": "One turn away",
  "La esquina DFL y las aristas DF y FL están juntas, pero giradas con F.": "The DFL corner and the DF and FL edges are together, but turned by F.",
  "Pareja arriba": "Pair on top",
  "La esquina DFL está en UBL y la arista FL en UL.": "The DFL corner is at UBL and the FL edge at UL.",
  "Esquina y arista DF arriba": "Corner and DF edge on top",
  "La esquina DFL está en UBR y la arista DF en UR.": "The DFL corner is at UBR and the DF edge at UR.",
  "Esquina en UFL": "Corner at UFL",
  "La esquina DFL está en UFL y la arista FL en UR.": "The DFL corner is at UFL and the FL edge at UR.",
  "Bloque 2x2x3": "2x2x3 block",
  "Se amplía el 2x2x2 hacia delante con la esquina DFL y las aristas DF y FL sin romper lo que ya está. Ejemplos.": "The 2x2x2 is extended to the front with the DFL corner and the DF and FL edges without breaking what is done. Examples.",
  "Dos aristas": "Two edges",
  "Seis aristas": "Six edges",
  "Dos arriba": "Two on top",
  "Arriba y en el medio": "On top and in the middle",
  "Cuatro repartidas": "Four spread out",
  "Aristas mal orientadas: UR y UF.": "Misoriented edges: UR and UF.",
  "Aristas mal orientadas: FR y UR.": "Misoriented edges: FR and UR.",
  "Aristas mal orientadas: UR, UL, UB y UF.": "Misoriented edges: UR, UL, UB and UF.",
  "Aristas mal orientadas: DR, FR, UR y UF.": "Misoriented edges: DR, FR, UR and UF.",
  "Aristas mal orientadas: DR, BR, FR, UR, UL y UF.": "Misoriented edges: DR, BR, FR, UR, UL and UF.",
  "Orientar aristas": "Edge orientation",
  "Se orientan las aristas que quedan fuera del bloque para terminar después solo con R y U. Una arista está mal si no puede llegar a su sitio solo con R y U; se arreglan de dos en dos con F o B.": "The edges outside the block are oriented so the rest can be solved with only R and U. An edge is bad if it cannot reach its place with only R and U; they are fixed two at a time with F or B.",
  "Bloque de la derecha": "Right block",
  "La esquina DFR está en UFR y la arista FR en UR.": "The DFR corner is at UFR and the FR edge at UR.",
  "La esquina DBR está en UBR y la arista BR en UR.": "The DBR corner is at UBR and the BR edge at UR.",
  "La esquina DFR está en su sitio pero girada y la arista FR en UR.": "The DFR corner is in place but twisted and the FR edge is at UR.",
  "Arista DR y dos esquinas arriba": "DR edge and two corners on top",
  "La arista DR y las esquinas DFR y DBR están arriba, juntas.": "The DR edge and the DFR and DBR corners are on top, together.",
  "F2L con R y U": "F2L with R and U",
  "Con las aristas orientadas, se termina el bloque de la derecha (las dos primeras capas) solo con R y U. Ejemplos.": "With the edges oriented, the right block (the first two layers) is finished with only R and U. Examples.",
  "Con las dos primeras capas y las aristas de arriba orientadas, coloca y orienta las esquinas de arriba a la vez. 42 casos.": "With the first two layers done and the top edges oriented, permutes and orients the top corners at once. 42 cases.",
  "Permutación de las aristas de arriba cuando las esquinas ya están resueltas: Ua, Ub, H y Z. 4 casos.": "Permutation of the top edges when the corners are already solved: Ua, Ub, H and Z. 4 cases.",
  "Dos bloques de 1x2x3 a los lados, CMLL para las esquinas de arriba y las seis últimas aristas solo con M y U.": "Two 1x2x3 blocks on the sides, CMLL for the top corners and the last six edges with only M and U.",
  "Bloque de 2x2x2, ampliarlo a 2x2x3, orientar las aristas, terminar las dos primeras capas con R y U y la última capa con COLL y EPLL.": "2x2x2 block, extend it to 2x2x3, orient the edges, finish the first two layers with R and U and the last layer with COLL and EPLL.",
  // ZZ
  "Orientar todas las aristas a la vez que se coloca la línea de abajo (EOLine), hacer las dos primeras capas solo con R, U y L sin rotar el cubo (ZZF2L) y terminar la última capa con OCLL y PLL, COLL y EPLL, o ZBLL.": "Orient all the edges while placing the bottom line (EOLine), build the first two layers with only R, U and L without rotating the cube (ZZF2L), and finish the last layer with OCLL and PLL, COLL and EPLL, or ZBLL.",
  "Orienta las 12 aristas y coloca la línea de abajo (las aristas blanca y verde y blanca y azul) a la vez. Una arista está bien orientada si se puede llevar a su sitio sin giros de F ni de B. Ejemplos de 10 situaciones típicas.": "Orient all 12 edges and place the bottom line (the white-green and white-blue edges) at the same time. An edge is oriented if it can be brought home without F or B turns. Examples of 10 typical situations.",
  "Con las aristas orientadas y la línea hecha, se construyen los dos bloques de 1x2x3 a los lados de la línea solo con R, U y L, sin rotar el cubo. Ejemplos de 8 pares en los huecos de la derecha y la izquierda.": "With the edges oriented and the line done, build the two 1x2x3 blocks on each side of the line with only R, U and L, without rotating the cube. Examples of 8 pairs in the right and left slots.",
  "Como en ZZ las aristas ya están orientadas, la cruz de arriba sale sola: solo hay que orientar las esquinas. 7 casos, después la PLL.": "Since the edges are already oriented in ZZ, the top cross comes for free: only the corners need orienting. 7 cases, then PLL.",
  "La línea ya está en su sitio y hay dos aristas mal orientadas, UF y UR. Se orientan con F R' F' sin mover la línea.": "The line is already in place and two edges are misoriented, UF and UR. F R' F' orients them without moving the line.",
  "Línea hecha y dos aristas mal orientadas, UR y BR. Se orientan con B U' B'.": "Line done and two misoriented edges, UR and BR. They are oriented with B U' B'.",
  "Línea hecha y dos aristas mal orientadas en el lado izquierdo, UL y FL.": "Line done and two misoriented edges on the left side, UL and FL.",
  "Línea hecha y las cuatro aristas de arriba mal orientadas. Se juntan con L, R y U para orientarlas todas con un solo giro de F (o de B).": "Line done and all four top edges misoriented. They are lined up with L, R and U so that a single F (or B) turn orients them all.",
  "Todas las aristas están bien orientadas, pero la capa de abajo está girada: la línea se coloca con un solo giro de D.": "All edges are oriented, but the bottom layer is turned: a single D turn places the line.",
  "Aristas orientadas y la arista blanca y verde arriba. Para no desorientar nada, la línea se hace solo con giros de U, D, R, L y dobles de F y B.": "Edges oriented and the white-green edge on top. To keep everything oriented, the line is built only with U, D, R and L turns and F and B half turns.",
  "Aristas orientadas y la línea rota: la arista blanca y verde está arriba a la derecha. R2 la baja y D' coloca la línea.": "Edges oriented and the line broken: the white-green edge is top right. R2 brings it down and D' places the line.",
  "La línea está rota y hay aristas mal orientadas, pero un solo giro de F arregla las dos cosas a la vez.": "The line is broken and some edges are misoriented, but a single F turn fixes both at once.",
  "Una sola arista mal orientada y la línea rota. Se aprovecha el F que orienta para colocar también la arista blanca y verde.": "A single misoriented edge and the line broken. The F that orients is also used to place the white-green edge.",
  "Aristas mal orientadas y las dos piezas de la línea fuera de sitio: se preparan con D y L' para que el F final oriente y coloque a la vez.": "Misoriented edges and both line pieces out of place: they are set up with D and L' so the final F orients and places at the same time.",
  "Esquina arriba con el blanco hacia la derecha y su arista atrás, en UB. Se mete en el hueco de delante con tres giros.": "Corner on top with white facing right and its edge at the back, in UB. It goes into the front slot in three turns.",
  "Esquina en la esquina opuesta (UBL) y arista en UL: primero se juntan en la capa de arriba y luego se meten como par.": "Corner in the opposite corner (UBL) and edge in UL: first they are paired on the top layer and then inserted together.",
  "Esquina ya abajo en su hueco pero girada (blanco hacia la derecha) y arista en UR. Se saca la esquina, se empareja y se vuelve a meter.": "Corner already down in its slot but twisted (white facing right) and edge in UR. Take the corner out, pair it and put it back.",
  "El par de atrás (hueco BR): esquina abajo con el blanco hacia atrás y arista en UR. Solo con R y U.": "The back pair (BR slot): corner down with white facing back and edge in UR. Only R and U.",
  "Par de atrás: esquina en UBR con el blanco hacia la derecha y arista delante, en UF.": "Back pair: corner in UBR with white facing right and edge at the front, in UF.",
  "Hueco de delante: esquina en UFL con el blanco hacia la izquierda y arista en UB. Es el mismo caso que ZZF2L 1, pero con L.": "Front slot: corner in UFL with white facing left and edge in UB. The same case as ZZF2L 1, but with L.",
  "Esquina en UFL con el blanco delante y arista en UL: un U para emparejarlas y se meten juntas.": "Corner in UFL with white at the front and edge in UL: a U pairs them and they go in together.",
  "Esquina en la esquina opuesta (UBR) y arista en UR: se juntan arriba con L y U y se meten como par.": "Corner in the opposite corner (UBR) and edge in UR: they are paired on top with L and U and inserted together.",
  "Tres esquinas giradas en el mismo sentido, con la esquina orientada delante a la izquierda: el Sune. Es el caso más común y la base de muchos otros.": "Three corners twisted the same way, with the oriented corner at front left: the Sune. It is the most common case and the basis of many others.",
  "El Sune al revés: tres esquinas giradas en sentido contrario, con la esquina orientada atrás a la derecha.": "The Sune reversed: three corners twisted the other way, with the oriented corner at back right.",
  "Ninguna esquina orientada, con el amarillo de dos en dos en los lados izquierdo y derecho.": "No corner oriented, with the yellow in pairs on the left and right sides.",
  "Ninguna esquina orientada: dos amarillos a la izquierda y los otros dos repartidos delante y detrás.": "No corner oriented: two yellows on the left and the other two split between front and back.",
  "Dos esquinas orientadas al fondo y las de delante con el amarillo mirando hacia delante, como dos faros.": "Two corners oriented at the back and the front ones with yellow facing forward, like two headlights.",
  "Dos esquinas orientadas en el lado izquierdo y las otras dos con el amarillo mirando hacia los lados.": "Two corners oriented on the left side and the other two with yellow facing the sides.",
  "Dos esquinas orientadas en diagonal y las otras dos con el amarillo mirando una hacia delante y otra a la izquierda.": "Two corners oriented diagonally and the other two with yellow facing one forward and one to the left.",
  "Colocar la línea": "Place the line",
  "Las dos cosas": "Both at once",
  "Bloque de la izquierda": "Left block",
  // Errores del servidor
  "Inicia sesión para hacer esto": "Log in to do this",
  "Ese email ya está registrado": "That email is already registered",
  "Email o contraseña incorrectos": "Wrong email or password",
  "Método no encontrado": "Method not found",
  "Grupo de casos no encontrado": "Case set not found",
  "Caso no encontrado": "Case not found",
  "Algoritmo no encontrado": "Algorithm not found",
  "Ese algoritmo no es de este caso": "That algorithm does not belong to this case",
  "Datos no válidos": "Invalid data",
  "Puzzle no encontrado": "Puzzle not found",
  "No hay tiempos": "There are no times",
  "Ese algoritmo no resuelve este caso": "That algorithm does not solve this case",
  "Ese algoritmo ya está en este caso": "That algorithm is already in this case",
  "El algoritmo está vacío": "The algorithm is empty",
  "El algoritmo tiene dos movimientos seguidos de la misma capa: júntalos": "The algorithm has two consecutive moves of the same layer: merge them",
  "Solo puedes borrar los algoritmos que has añadido tú": "You can only delete the algorithms you added",
  "Hay demasiados casos: elige menos grupos": "Too many cases: choose fewer groups",
  "Corte imposible en esta posición": "That slice is not possible in this position",
  "Tu cuenta está bloqueada": "Your account is blocked",
  "Solo para administradores": "Administrators only",
  "Usuario no encontrado": "User not found",
  "No se puede moderar a un administrador": "An administrator cannot be moderated",
  "Texto no encontrado": "Text not found",
  "El nombre es demasiado largo": "The name is too long",
  "Falta configurar GITHUB_TOKEN en el servidor": "GITHUB_TOKEN is not set on the server",
  "No se pudo conectar con GitHub": "Could not connect to GitHub",
  "Recupera el algoritmo antes de editarlo": "Restore the algorithm before editing it",
  "Ese algoritmo se quitó de la web: recupéralo desde el panel de administración": "That algorithm was removed from the site: restore it from the admin panel",
};

// Textos con partes variables
const PATTERNS: [RegExp, (m: RegExpMatchArray, tr: (s: string) => string) => string][] = [
  [/^Arriba: (.+) · Abajo: (.+)\.$/, (m, tr) => `Top: ${tr(m[1])} · Bottom: ${tr(m[2])}.`],
  [/^Se resuelve con el algoritmo de paridad y un (\S+) de 3x3 \(con el giro de capa que haga falta entre medias\)\.$/,
    (m) => `Solved with the parity algorithm plus a 3x3 ${m[1]} (with whatever layer turn is needed in between).`],
  [/^Paridad \+ (.+)$/, (m) => `Parity + ${m[1]}`],
  [/^Movimiento no válido: (.*)$/, (m) => `Invalid move: ${m[1]}`],
  [/^GitHub no aceptó la publicación \((\d+)\)$/, (m) => `GitHub did not accept the publish (${m[1]})`],
  [/^El algoritmo es demasiado largo \(máximo (\d+) movimientos\)$/, (m) => `The algorithm is too long (up to ${m[1]} moves)`],
  [/^(.+) (\d+)$/, (m, tr) => `${tr(m[1])} ${m[2]}`], // "Orientadas 2" → "Oriented 2"
];

// Textos que el administrador ha editado, con su traducción (data/texts.json y después el servidor)
let OVERRIDES: Record<string, string> = {};
const textListeners = new Set<() => void>();

export function setTextOverrides(map: Record<string, string>) {
  OVERRIDES = map ?? {};
  textListeners.forEach((f) => f());
}

/** Carga las traducciones de los textos editados: primero las publicadas y después las del servidor. */
export async function loadTexts() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/texts.json`);
    if (r.ok) setTextOverrides(await r.json());
  } catch { /* sin archivo: se queda el diccionario */ }
  try {
    setTextOverrides(await api<Record<string, string>>("/texts"));
  } catch { /* servidor sin responder */ }
}

/** Vuelve a pedir al servidor las traducciones (después de editar un texto). */
export async function refreshTexts() {
  try { setTextOverrides(await api<Record<string, string>>("/texts")); } catch { /* sin servidor */ }
}

function toEnglish(s: string): string {
  if (s in OVERRIDES) return OVERRIDES[s];
  if (s in DATA_EN) return DATA_EN[s];
  for (const [re, fn] of PATTERNS) {
    const m = s.match(re);
    if (m) return fn(m, toEnglish);
  }
  return s;
}

export interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
  td: (s: string) => string;
}

export function makeI18n(lang: Lang, setLang: (l: Lang) => void = () => {}): I18n {
  const i = lang === "es" ? 0 : 1;
  return {
    lang,
    setLang,
    t: (key, vars) => UI[key][i].replace(/\{(\w+)\}/g, (_, v) => String(vars?.[v] ?? "")),
    td: (s) => (lang === "es" || !s ? s : toEnglish(s)),
  };
}

const initial = (): Lang => {
  const saved = localStorage.getItem("lang");
  if (saved === "es" || saved === "en") return saved;
  return navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
};

const Ctx = createContext<I18n>(makeI18n("es"));
// eslint-disable-next-line react-refresh/only-export-components
export const useI18n = () => useContext(Ctx);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  const [texts, setTexts] = useState(0); // cambia al llegar las traducciones de los textos editados

  useEffect(() => {
    const changed = () => setTexts((n) => n + 1);
    textListeners.add(changed);
    loadTexts();
    return () => { textListeners.delete(changed); };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("lang", lang);
  }, [lang]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(() => makeI18n(lang, setLangState), [lang, texts]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
