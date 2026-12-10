# Monzo

Monzo: saldo de la cuenta y de las huchas de ahorro

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **Monzo** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Monzo solo funciona con cuentas del Reino Unido y necesita un cliente OAuth (gratuito):

1. En el [portal de desarrolladores de Monzo](https://developers.monzo.com), crea un cliente OAuth **confidencial**. Su URL de redirección es la que Gladys muestra en la pestaña Configuración de la integración.
2. Introduce el **ID de cliente** y el **secreto de cliente** en Gladys y guarda.
3. Pulsa **Conectar**, inicia sesión en Monzo y **aprueba el acceso en la app de Monzo** (autenticación reforzada). Sin esta aprobación, Monzo rechaza cualquier lectura.
4. Usa **Probar la conexión** para comprobarlo y lanza una búsqueda de dispositivos.

El intervalo de actualización (5 minutos por defecto, mínimo un minuto) fija la frecuencia de lectura de los saldos. Los tokens se renuevan solos; si Monzo pide una nueva aprobación, pulsa **Conectar** otra vez.

## Uso

Se crea un dispositivo por cada cuenta abierta (saldo, saldo con huchas, gastado hoy) y otro por cada hucha (saldo). Los importes están en libras esterlinas.

## Escenas y paneles

- **Disparador «Saldo modificado»**: se activa cuando cambia el saldo de una cuenta o hucha. Filtro opcional por cuenta o hucha; variables: nombre, tipo, saldo, saldo anterior, variación, moneda.
- **Acción «Actualizar saldos de Monzo»**: lee Monzo ahora mismo (salidas: número de cuentas y huchas).
- **Acción «Obtener un saldo de Monzo»**: devuelve el saldo y la moneda de una cuenta o hucha.
- **Widget «Saldos de Monzo»**: el saldo de cada cuenta y hucha, con botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abre una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-monzo/issues).
