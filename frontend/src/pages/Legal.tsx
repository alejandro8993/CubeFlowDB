import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import { pageMeta } from "../seo";
import { LEGAL_UPDATED, OWNER, SUPPORT_EMAIL } from "../site";
import { useMeta } from "../useMeta";

// Aviso legal, términos y condiciones y política de privacidad (texto en los dos idiomas)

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
const SITE = "www.cubeflowdb.com";

export function LegalNotice() {
  const i18n = useI18n();
  const { lang } = i18n;
  useMeta(pageMeta(i18n, "legal"));
  if (lang === "en") {
    return (
      <Doc title="Legal notice">
        <h3>Owner of the website</h3>
        <p>
          In accordance with article 10 of Spanish Law 34/2002, of 11 July, on information society services and electronic commerce (LSSI-CE),
          these are the details of the owner of this website:
        </p>
        <ul>
          <li><strong>Owner:</strong> {OWNER.name}</li>
          {OWNER.nif && <li><strong>Tax ID (NIF):</strong> {OWNER.nif}</li>}
          {OWNER.address && <li><strong>Address:</strong> {OWNER.address.en}</li>}
          <li><strong>Email:</strong> <Mail /></li>
          <li><strong>Website:</strong> {SITE}, under the trade name "CubeFlowDB".</li>
        </ul>
        <h3>Purpose</h3>
        <p>
          This legal notice governs access to and use of {SITE} ("CubeFlowDB"). By browsing the website you accept it, together with
          the <Link to="/terminos/">terms and conditions</Link> and the <Link to="/privacidad/">privacy policy</Link>.
        </p>
        <h3>Intellectual and industrial property</h3>
        <p>
          All rights reserved. The source code, the design and interface, the logo, the puzzle diagrams and viewers, the texts and the
          algorithm database (its selection, arrangement and presentation) belong to the owner and are protected by Spanish and international
          intellectual and industrial property law, including the sui generis database right.
        </p>
        <p>Without the owner's prior written permission, you may not reproduce, distribute, publicly communicate, transform or otherwise exploit these elements, in whole or in part. In particular, you may not:</p>
        <ul>
          <li>systematically copy or extract the algorithm database or substantial parts of it, by hand or with automated tools (scraping, bulk downloads, use of the API);</li>
          <li>use the code, design or content to build similar websites, apps or services;</li>
          <li>use the content for text and data mining or to train artificial intelligence systems. The owner expressly reserves these rights under article 4(3) of Directive (EU) 2019/790.</li>
        </ul>
        <p>You may browse the website, use it to learn and practice, and link to any of its pages, as long as you do not reproduce its content or suggest a relationship with CubeFlowDB that does not exist.</p>
        <p>
          Solving algorithms and puzzle notation are common knowledge of the speedcubing community: the owner does not claim them and you can use them freely.
          What is protected is the way CubeFlowDB collects, organizes and presents them.
        </p>
        <p>
          The source code is published on GitHub without a license to use it: being able to see it does not give permission to copy, modify or reuse it.
          The conditions are in the LICENSE file of the repository. Third-party libraries used by the website keep their own licenses.
        </p>
        <p>
          "CubeFlowDB" and its logo identify this website. "Rubik's Cube" and the names of other puzzles may be registered trademarks of their respective owners;
          CubeFlowDB is not affiliated with or sponsored by them.
        </p>
        <h3>User content</h3>
        <p>The algorithms added by users are governed by the terms and conditions. If you think any content on the website infringes your rights, write to <Mail /> and we will review it.</p>
        <h3>Liability</h3>
        <p>
          The owner tries to keep the information on the website correct and the website available, but does not guarantee that there will be no errors or interruptions,
          and is not liable for damages arising from the use of the website, except where the law does not allow it to be excluded.
        </p>
        <p>The website contains links to third-party sites (for example, social networks). The owner does not control those sites and is not responsible for their content.</p>
        <h3>Applicable law and jurisdiction</h3>
        <p>This legal notice is governed by Spanish law. Any dispute will be settled by the courts that have jurisdiction under the law; if you are a consumer, you may go to the courts of your place of residence.</p>
        <h3>Contact</h3>
        <p>For any question, use the <Link to="/contacto/">contact page</Link> or write to <Mail />.</p>
      </Doc>
    );
  }
  return (
    <Doc title="Aviso legal">
      <h3>Datos del titular</h3>
      <p>
        En cumplimiento del artículo 10 de la Ley 34/2002, de 11 de julio, de servicios de la sociedad de la información y de comercio electrónico (LSSI-CE),
        estos son los datos del titular de esta web:
      </p>
      <ul>
        <li><strong>Titular:</strong> {OWNER.name}</li>
        {OWNER.nif && <li><strong>NIF:</strong> {OWNER.nif}</li>}
        {OWNER.address && <li><strong>Domicilio:</strong> {OWNER.address.es}</li>}
        <li><strong>Correo electrónico:</strong> <Mail /></li>
        <li><strong>Sitio web:</strong> {SITE}, con el nombre comercial «CubeFlowDB».</li>
      </ul>
      <h3>Objeto</h3>
      <p>
        Este aviso legal regula el acceso y el uso de {SITE} («CubeFlowDB»). Navegar por la web supone aceptarlo, junto con
        los <Link to="/terminos/">términos y condiciones</Link> y la <Link to="/privacidad/">política de privacidad</Link>.
      </p>
      <h3>Propiedad intelectual e industrial</h3>
      <p>
        Todos los derechos reservados. El código fuente, el diseño y la interfaz, el logotipo, los diagramas y visores de los puzzles, los textos y la base de datos
        de algoritmos (su selección, organización y presentación) son propiedad del titular y están protegidos por la legislación española e internacional de
        propiedad intelectual e industrial, incluido el derecho sui generis sobre las bases de datos.
      </p>
      <p>Sin la autorización previa y por escrito del titular no está permitido reproducir, distribuir, comunicar públicamente, transformar ni explotar de ninguna otra forma, total o parcialmente, estos elementos. En particular, no está permitido:</p>
      <ul>
        <li>copiar o extraer de forma sistemática la base de datos de algoritmos o partes sustanciales de ella, a mano o con programas automáticos (scraping, descargas masivas, uso de la API);</li>
        <li>usar el código, el diseño o el contenido para crear webs, aplicaciones o servicios similares;</li>
        <li>usar el contenido para minería de textos y datos o para entrenar sistemas de inteligencia artificial. El titular se reserva expresamente estos derechos conforme al artículo 4.3 de la Directiva (UE) 2019/790.</li>
      </ul>
      <p>Sí puedes navegar por la web, usarla para aprender y practicar, y enlazar a cualquiera de sus páginas, siempre que no reproduzcas su contenido ni des a entender una relación con CubeFlowDB que no existe.</p>
      <p>
        Los algoritmos de resolución y la notación de los puzzles son conocimiento común de la comunidad del speedcubing: el titular no los reclama como propios y puedes usarlos libremente.
        Lo que está protegido es la forma en que CubeFlowDB los recopila, organiza y presenta.
      </p>
      <p>
        El código fuente se publica en GitHub sin licencia de uso: que se pueda ver no da permiso para copiarlo, modificarlo ni reutilizarlo.
        Las condiciones están en el archivo LICENSE del repositorio. Las bibliotecas de terceros que usa la web conservan sus propias licencias.
      </p>
      <p>
        «CubeFlowDB» y su logotipo identifican a esta web. «Rubik's Cube» y los nombres de otros puzzles pueden ser marcas registradas de sus respectivos titulares;
        CubeFlowDB no está afiliada a ellos ni cuenta con su patrocinio.
      </p>
      <h3>Contenido de los usuarios</h3>
      <p>Los algoritmos que añaden los usuarios se rigen por los términos y condiciones. Si crees que algún contenido de la web infringe tus derechos, escribe a <Mail /> y lo revisaremos.</p>
      <h3>Responsabilidad</h3>
      <p>
        El titular procura que la información de la web sea correcta y que la web esté disponible, pero no garantiza la ausencia de errores ni de interrupciones,
        y no responde de los daños derivados del uso de la web, salvo en lo que la ley no permita excluir.
      </p>
      <p>La web contiene enlaces a sitios de terceros (por ejemplo, redes sociales). El titular no controla esos sitios ni responde de su contenido.</p>
      <h3>Ley aplicable y jurisdicción</h3>
      <p>Este aviso legal se rige por la legislación española. Cualquier controversia se resolverá ante los juzgados y tribunales competentes según la ley; si eres consumidor, podrás acudir a los de tu domicilio.</p>
      <h3>Contacto</h3>
      <p>Para cualquier duda, usa la <Link to="/contacto/">página de contacto</Link> o escribe a <Mail />.</p>
    </Doc>
  );
}

export function Terms() {
  const i18n = useI18n();
  const { lang } = i18n;
  useMeta(pageMeta(i18n, "terms"));
  if (lang === "en") {
    return (
      <Doc title="Terms and conditions">
        <p>These terms govern the use of CubeFlowDB. By using the website you accept them; if you do not agree, please do not use it.</p>
        <h3>The service</h3>
        <p>
          CubeFlowDB is a free website with algorithms to solve the Rubik's Cube and other puzzles, a training mode and a timer.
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
          The design, code, diagrams, texts and algorithm collection of the website are protected (all rights reserved): see the <Link to="/aviso-legal/">legal notice</Link>.
        </p>
        <h3>No warranty</h3>
        <p>
          The website is provided as is. We try to keep the algorithms correct and the website always available, but we cannot guarantee it:
          there may be mistakes or interruptions. We are not liable for damages arising from the use of the website, except where the law does not allow it to be excluded.
        </p>
        <h3>Privacy</h3>
        <p>How we handle your data is explained in the <Link to="/privacidad/">privacy policy</Link>.</p>
        <h3>Changes</h3>
        <p>We may change these terms; the date above shows the latest version. If you keep using the website afterwards, you accept the changes.</p>
        <h3>Contact</h3>
        <p>For any question, use the <Link to="/contacto/">contact page</Link> or write to <Mail />.</p>
      </Doc>
    );
  }
  return (
    <Doc title="Términos y condiciones">
      <p>Estos términos regulan el uso de CubeFlowDB. Al usar la web los aceptas; si no estás de acuerdo, no la uses.</p>
      <h3>El servicio</h3>
      <p>
        CubeFlowDB es una web gratuita con algoritmos para resolver el cubo de Rubik y otros puzzles, un modo entrenamiento y un cronómetro.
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
        El diseño, el código, los diagramas, los textos y la recopilación de algoritmos de la web están protegidos (todos los derechos reservados): consulta el <Link to="/aviso-legal/">aviso legal</Link>.
      </p>
      <h3>Sin garantías</h3>
      <p>
        La web se ofrece tal cual. Intentamos que los algoritmos sean correctos y que la web esté siempre disponible, pero no lo podemos garantizar:
        puede haber errores o interrupciones. No respondemos de los daños derivados del uso de la web, salvo en lo que la ley no permita excluir.
      </p>
      <h3>Privacidad</h3>
      <p>Cómo tratamos tus datos se explica en la <Link to="/privacidad/">política de privacidad</Link>.</p>
      <h3>Cambios</h3>
      <p>Podemos cambiar estos términos; la fecha de arriba indica la última versión. Si sigues usando la web después, aceptas los cambios.</p>
      <h3>Contacto</h3>
      <p>Para cualquier duda, usa la <Link to="/contacto/">página de contacto</Link> o escribe a <Mail />.</p>
    </Doc>
  );
}

export function Privacy() {
  const i18n = useI18n();
  const { lang } = i18n;
  useMeta(pageMeta(i18n, "privacy"));
  if (lang === "en") {
    return (
      <Doc title="Privacy policy">
        <p>This policy explains what data CubeFlowDB handles, what for, and what rights you have.</p>
        <h3>Who is responsible</h3>
        <p>
          The controller of your data is {OWNER.name}, owner of CubeFlowDB (full details in the <Link to="/aviso-legal/">legal notice</Link>).
          For anything related to your data, write to <Mail /> or use the <Link to="/contacto/">contact page</Link>.
        </p>
        <h3>What data we handle</h3>
        <ul>
          <li><strong>Account:</strong> name, email and password. We only store a hash of the password, never the password itself.</li>
          <li><strong>What you save with your account:</strong> the algorithms you add, your votes, your favorites and your timer times. The algorithms you add are shown to everyone without saying who added them.</li>
          <li><strong>Contact form:</strong> your name, your email and the message you write.</li>
          <li>
            <strong>In your browser (local storage):</strong> your session, the language and your preferences (for example the cases chosen in training mode or the timer options).
            We do not use tracking cookies, advertising or analytics tools.
          </li>
          <li><strong>Visits:</strong> we count how many times each page is viewed per day, anonymously: only the page address, with no cookies, no IP address and nothing that could tell who visits it.</li>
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
          <li>MongoDB Atlas (MongoDB, Inc.): the database where accounts, what you save with them and the contact form messages are stored.</li>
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
      <p>Esta política explica qué datos trata CubeFlowDB, para qué y qué derechos tienes.</p>
      <h3>Responsable</h3>
      <p>
        El responsable de tus datos es {OWNER.name}, titular de CubeFlowDB (todos sus datos están en el <Link to="/aviso-legal/">aviso legal</Link>).
        Para cualquier cuestión sobre ellos, escribe a <Mail /> o usa la <Link to="/contacto/">página de contacto</Link>.
      </p>
      <h3>Qué datos tratamos</h3>
      <ul>
        <li><strong>Cuenta:</strong> nombre, correo electrónico y contraseña. De la contraseña solo guardamos un resumen cifrado (hash), nunca la contraseña.</li>
        <li><strong>Lo que guardas con tu cuenta:</strong> los algoritmos que añades, tus votos, tus favoritos y los tiempos del cronómetro. Los algoritmos que añades se muestran a todos sin decir quién los añadió.</li>
        <li><strong>Formulario de contacto:</strong> tu nombre, tu correo y el mensaje que escribes.</li>
        <li>
          <strong>En tu navegador (almacenamiento local):</strong> la sesión iniciada, el idioma y tus preferencias (por ejemplo, los casos elegidos en el modo entrenamiento o las opciones del cronómetro).
          No usamos cookies de seguimiento, publicidad ni herramientas de analítica.
        </li>
        <li><strong>Visitas:</strong> contamos cuántas veces se ve cada página al día, de forma anónima: solo la dirección de la página, sin cookies, sin tu IP y sin nada que permita saber quién la visita.</li>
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
        <li>MongoDB Atlas (MongoDB, Inc.): la base de datos donde se guardan las cuentas, lo que guardas con ellas y los mensajes del formulario de contacto.</li>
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
