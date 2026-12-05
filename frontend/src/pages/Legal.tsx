import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import { LEGAL_UPDATED, SUPPORT_EMAIL } from "../site";

// Términos y condiciones y política de privacidad (texto en los dos idiomas)

function Doc({ title, children }: { title: string; children: ReactNode }) {
  const { lang } = useI18n();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <article className="legal">
      <h2>{title}</h2>
      <p className="muted small">{lang === "es" ? "Última actualización" : "Last updated"}: {LEGAL_UPDATED[lang]}</p>
      {children}
    </article>
  );
}

const Mail = () => <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

export function Terms() {
  const { lang } = useI18n();
  if (lang === "en") {
    return (
      <Doc title="Terms and conditions">
        <p>These terms govern the use of CubeFlow. By using the website you accept them; if you do not agree, please do not use it.</p>
        <h3>The service</h3>
        <p>
          CubeFlow is a free website with algorithms to solve the Rubik's Cube and other puzzles, a training mode and a timer.
          You can use it without an account; with an account you can save favorites, vote, add algorithms and keep your times.
        </p>
        <h3>Your account</h3>
        <ul>
          <li>The details you give when signing up must be true, and your password must be yours alone. You are responsible for what is done with your account.</li>
          <li>You can stop using it whenever you want and ask us to delete it by writing to <Mail />.</li>
          <li>We may suspend or delete accounts that break these terms.</li>
        </ul>
        <h3>What you publish</h3>
        <ul>
          <li>The algorithms you add are checked automatically and shown to every user, without your name.</li>
          <li>By adding one, you allow us to show it on the website for free for as long as you do not delete it. You can delete yours at any time.</li>
          <li>You may not use the website to send spam, to try to overload it, to access data or systems without permission, or to make massive automated use of it.</li>
        </ul>
        <h3>Intellectual property</h3>
        <p>
          Algorithms and puzzle notation are common knowledge of the speedcubing community, and you can use them freely to learn and practice.
          The design, code, diagrams and texts of the website belong to CubeFlow.
        </p>
        <h3>No warranty</h3>
        <p>
          The website is provided as is. We try to keep the algorithms correct and the website always available, but we cannot guarantee it:
          there may be mistakes or interruptions. We are not liable for damages arising from the use of the website, except where the law does not allow it to be excluded.
        </p>
        <h3>Privacy</h3>
        <p>How we handle your data is explained in the <Link to="/privacidad">privacy policy</Link>.</p>
        <h3>Changes</h3>
        <p>We may change these terms; the date above shows the latest version. If you keep using the website afterwards, you accept the changes.</p>
        <h3>Contact</h3>
        <p>For any question, use the <Link to="/contacto">contact page</Link> or write to <Mail />.</p>
      </Doc>
    );
  }
  return (
    <Doc title="Términos y condiciones">
      <p>Estos términos regulan el uso de CubeFlow. Al usar la web los aceptas; si no estás de acuerdo, no la uses.</p>
      <h3>El servicio</h3>
      <p>
        CubeFlow es una web gratuita con algoritmos para resolver el cubo de Rubik y otros puzzles, un modo entrenamiento y un cronómetro.
        Se puede usar sin cuenta; con una cuenta puedes guardar favoritos, votar, añadir algoritmos y guardar tus tiempos.
      </p>
      <h3>Tu cuenta</h3>
      <ul>
        <li>Los datos que des al registrarte tienen que ser ciertos y tu contraseña, solo tuya. Eres responsable de lo que se haga con tu cuenta.</li>
        <li>Puedes dejar de usarla cuando quieras y pedir que la borremos escribiendo a <Mail />.</li>
        <li>Podemos suspender o borrar las cuentas que incumplan estos términos.</li>
      </ul>
      <h3>Lo que publicas</h3>
      <ul>
        <li>Los algoritmos que añades se comprueban automáticamente y se muestran a todos los usuarios, sin tu nombre.</li>
        <li>Al añadir uno, nos permites mostrarlo en la web de forma gratuita mientras no lo borres. Puedes borrar los tuyos cuando quieras.</li>
        <li>No está permitido usar la web para enviar spam, intentar saturarla, acceder sin permiso a datos o sistemas, ni hacer un uso automatizado masivo.</li>
      </ul>
      <h3>Propiedad intelectual</h3>
      <p>
        Los algoritmos y la notación de los puzzles son conocimiento común de la comunidad del speedcubing y puedes usarlos libremente para aprender y practicar.
        El diseño, el código, los diagramas y los textos de la web pertenecen a CubeFlow.
      </p>
      <h3>Sin garantías</h3>
      <p>
        La web se ofrece tal cual. Intentamos que los algoritmos sean correctos y que la web esté siempre disponible, pero no lo podemos garantizar:
        puede haber errores o interrupciones. No respondemos de los daños derivados del uso de la web, salvo en lo que la ley no permita excluir.
      </p>
      <h3>Privacidad</h3>
      <p>Cómo tratamos tus datos se explica en la <Link to="/privacidad">política de privacidad</Link>.</p>
      <h3>Cambios</h3>
      <p>Podemos cambiar estos términos; la fecha de arriba indica la última versión. Si sigues usando la web después, aceptas los cambios.</p>
      <h3>Contacto</h3>
      <p>Para cualquier duda, usa la <Link to="/contacto">página de contacto</Link> o escribe a <Mail />.</p>
    </Doc>
  );
}

export function Privacy() {
  const { lang } = useI18n();
  if (lang === "en") {
    return (
      <Doc title="Privacy policy">
        <p>This policy explains what data CubeFlow handles, what for, and what rights you have.</p>
        <h3>Who is responsible</h3>
        <p>CubeFlow is responsible for your data. For anything related to it, write to <Mail /> or use the <Link to="/contacto">contact page</Link>.</p>
        <h3>What data we handle</h3>
        <ul>
          <li><strong>Account:</strong> name, email and password. We only store a hash of the password, never the password itself.</li>
          <li><strong>What you save with your account:</strong> the algorithms you add, your votes, your favorites and your timer times. The algorithms you add are shown to everyone without saying who added them.</li>
          <li><strong>Contact form:</strong> your name, your email and the message you write.</li>
          <li>
            <strong>In your browser (local storage):</strong> your session, the language and your preferences (for example the cases chosen in training mode or the timer options).
            We do not use tracking cookies, advertising or analytics tools.
          </li>
        </ul>
        <h3>What we use it for</h3>
        <ul>
          <li>To create and keep your account so you can save favorites, votes, algorithms and times (basis: providing the service you request when signing up).</li>
          <li>To answer your questions and suggestions (basis: your consent when sending the form).</li>
          <li>To keep the website secure and working (basis: legitimate interest).</li>
        </ul>
        <p>We do not sell your data or use it for advertising.</p>
        <h3>Who else handles it</h3>
        <p>To run the website we use these providers, which handle the data only to provide their service to us:</p>
        <ul>
          <li>GitHub Pages (GitHub, Inc.): hosts the website.</li>
          <li>Render (Render Services, Inc.): runs the server.</li>
          <li>MongoDB Atlas (MongoDB, Inc.): the database where accounts and what you save with them are stored.</li>
          <li>FormSubmit: forwards the messages of the contact form to our email.</li>
          <li>Gmail (Google): where we receive and answer those messages.</li>
        </ul>
        <p>Some of these providers may process data outside the European Economic Area, with the safeguards required by law (such as standard contractual clauses).</p>
        <h3>How long we keep it</h3>
        <ul>
          <li>Account data, for as long as the account exists. If you ask us to delete it, we delete the account and its associated data.</li>
          <li>Contact messages, for as long as needed to deal with them.</li>
          <li>What is stored in your browser, until you log out or clear it from the browser.</li>
        </ul>
        <h3>Your rights</h3>
        <p>
          You can request access to, rectification, erasure and portability of your data, object to or restrict its processing, and withdraw your consent at any time by writing to <Mail />.
          If you think we have not handled your data properly, you can complain to your data protection authority (in Spain, the Agencia Española de Protección de Datos, <a href="https://www.aepd.es" target="_blank" rel="noreferrer">www.aepd.es</a>).
        </p>
        <h3>Minors</h3>
        <p>Anyone can use the website without an account. To create an account you must be at least 14 years old or have permission from your parents or guardians.</p>
        <h3>Changes</h3>
        <p>If we change this policy, we will update the date above.</p>
      </Doc>
    );
  }
  return (
    <Doc title="Política de privacidad">
      <p>Esta política explica qué datos trata CubeFlow, para qué y qué derechos tienes.</p>
      <h3>Responsable</h3>
      <p>CubeFlow es el responsable de tus datos. Para cualquier cuestión sobre ellos, escribe a <Mail /> o usa la <Link to="/contacto">página de contacto</Link>.</p>
      <h3>Qué datos tratamos</h3>
      <ul>
        <li><strong>Cuenta:</strong> nombre, correo electrónico y contraseña. De la contraseña solo guardamos un resumen cifrado (hash), nunca la contraseña.</li>
        <li><strong>Lo que guardas con tu cuenta:</strong> los algoritmos que añades, tus votos, tus favoritos y los tiempos del cronómetro. Los algoritmos que añades se muestran a todos sin decir quién los añadió.</li>
        <li><strong>Formulario de contacto:</strong> tu nombre, tu correo y el mensaje que escribes.</li>
        <li>
          <strong>En tu navegador (almacenamiento local):</strong> la sesión iniciada, el idioma y tus preferencias (por ejemplo, los casos elegidos en el modo entrenamiento o las opciones del cronómetro).
          No usamos cookies de seguimiento, publicidad ni herramientas de analítica.
        </li>
      </ul>
      <h3>Para qué los usamos</h3>
      <ul>
        <li>Crear y mantener tu cuenta para que puedas guardar favoritos, votos, algoritmos y tiempos (base: la prestación del servicio que pides al registrarte).</li>
        <li>Responder a tus consultas y sugerencias (base: tu consentimiento al enviar el formulario).</li>
        <li>Mantener la web segura y funcionando (base: interés legítimo).</li>
      </ul>
      <p>No vendemos tus datos ni los usamos para publicidad.</p>
      <h3>Quién más los trata</h3>
      <p>Para que la web funcione usamos estos proveedores, que tratan los datos solo para prestarnos su servicio:</p>
      <ul>
        <li>GitHub Pages (GitHub, Inc.): aloja la web.</li>
        <li>Render (Render Services, Inc.): ejecuta el servidor.</li>
        <li>MongoDB Atlas (MongoDB, Inc.): la base de datos donde se guardan las cuentas y lo que guardas con ellas.</li>
        <li>FormSubmit: reenvía a nuestro correo los mensajes del formulario de contacto.</li>
        <li>Gmail (Google): donde recibimos y respondemos esos mensajes.</li>
      </ul>
      <p>Algunos de estos proveedores pueden tratar datos fuera del Espacio Económico Europeo, con las garantías que exige la ley (como las cláusulas contractuales tipo).</p>
      <h3>Cuánto tiempo los guardamos</h3>
      <ul>
        <li>Los datos de la cuenta, mientras exista la cuenta. Si nos pides borrarla, eliminamos la cuenta y los datos asociados.</li>
        <li>Los mensajes de contacto, el tiempo necesario para atenderlos.</li>
        <li>Lo guardado en tu navegador, hasta que cierres sesión o lo borres desde el navegador.</li>
      </ul>
      <h3>Tus derechos</h3>
      <p>
        Puedes pedir el acceso, la rectificación, la supresión y la portabilidad de tus datos, oponerte a su tratamiento o pedir que se limite, y retirar tu consentimiento en cualquier momento escribiendo a <Mail />.
        Si crees que no hemos tratado bien tus datos, puedes reclamar ante la autoridad de protección de datos (en España, la Agencia Española de Protección de Datos, <a href="https://www.aepd.es" target="_blank" rel="noreferrer">www.aepd.es</a>).
      </p>
      <h3>Menores</h3>
      <p>Cualquiera puede usar la web sin cuenta. Para crear una cuenta hay que tener al menos 14 años o contar con el permiso de los padres o tutores.</p>
      <h3>Cambios</h3>
      <p>Si cambiamos esta política, actualizaremos la fecha de arriba.</p>
    </Doc>
  );
}
