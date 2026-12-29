
'use client';
// Tells Next.js that this component must run on the client.
// This is necessary because we use React state, event listeners,
// browser window dimensions, and direct DOM manipulation.
import {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useLayoutEffect,
  useEffect,
  useId
} from 'react';
// Import the CSS module containing the retro window styling.
// CSS modules locally scope class names to prevent naming conflicts.
import styles from './RetroPrompt.module.css';
/* =========================================================
   1. CREATE THE PROMPT CONTEXT
   ========================================================= */
// Create a React Context that allows components throughout
// the application to access the retroPrompt function.
// The initial value is null because no provider has been
// established yet.
// Context prevents us from having to manually pass the
// retroPrompt function through multiple levels of props.
const PromptContext = createContext(null);
/* =========================================================
   2. CUSTOM REACT HOOK
   ========================================================= */
// This custom hook allows any component inside the provider
// to access the retroPrompt function.
// Example:
// const retroPrompt = useRetroPrompt();
// const answer = await retroPrompt("What is your name?");
export function useRetroPrompt() {
  // Retrieve the current value stored inside PromptContext.
  // This value will be the retroPrompt function supplied
  // by RetroPromptProvider.
  const prompt = useContext(PromptContext);
  // If the context is null, the component calling this hook
  // is not inside a RetroPromptProvider.
  // Throw an error instead of allowing the application to
  // attempt to call a nonexistent function.
  if (!prompt) {
    throw new Error('RetroPromptProvider is required');
  }
  // Return the retroPrompt function so the calling component
  // can create new prompt windows.
  return prompt;
}
/* =========================================================
   3. RETRO PROMPT PROVIDER
   ========================================================= */
// The provider is responsible for:
// 1. Creating new prompt windows.
// 2. Keeping track of all currently active prompts.
// 3. Storing unresolved Promises.
// 4. Returning user input to the original calling function.
// 5. Removing windows when they are closed.
// The children prop represents everything placed inside
// the RetroPromptProvider component.
export function RetroPromptProvider({ children }) {
  /* -------------------------------------------------------
     PROVIDER STATE AND REFERENCES
     ------------------------------------------------------- */
  // Store an array containing every currently active prompt.
  // Each object in this array represents one prompt window.
  // Example:
  // [
  //   {
  //     id: 1,
  //     message: "What is your name?",
  //     defaultValue: "",
  //     title: "System Prompt"
  //   }
  // ]
  // Updating this state causes React to re-render the
  // provider and display or remove the appropriate windows.
  const [prompts, setPrompts] = useState([]);
  // Store a numerical counter used to assign every prompt
  // window a unique ID.
  // useRef is used instead of useState because changing
  // this number does not need to cause a re-render.
  // The value persists between component renders.
  const nextId = useRef(0);
  // Store a JavaScript Map containing unresolved Promise
  // resolve functions.
  // The key is the unique prompt ID.
  // The value is the Promise's resolve function.
  // Conceptually:
  // Map {
  //   1 => resolveFunctionForPrompt1,
  //   2 => resolveFunctionForPrompt2
  // }
  // This allows each prompt to independently return its
  // result to whichever function originally opened it.
  // useRef is appropriate because modifying the Map
  // does not directly affect the rendered interface.
  const pending = useRef(new Map());
  /* -------------------------------------------------------
     CREATE A NEW PROMPT
     ------------------------------------------------------- */
  // useCallback preserves the identity of the retroPrompt
  // function between renders.
  // This is particularly useful because the function is
  // passed into a React Context provider.
  // Parameters:
  // message:
  //   The question or instructions displayed to the user.
  // defaultValue:
  //   The initial text inside the input field.
  //   Defaults to an empty string.
  // title:
  //   The text displayed inside the window's title bar.
  //   Defaults to "System Prompt".
  const retroPrompt = useCallback(
    (message, defaultValue = '', title = 'System Prompt') => {
      // Return a new Promise.
      // Unlike the browser's built-in prompt(), this
      // custom prompt does not block JavaScript execution.
      // Instead, the Promise remains pending until the
      // user presses OK, Cancel, Escape, or Close.
      // This allows us to use:
      // const answer = await retroPrompt("Enter your name");
      return new Promise(resolve => {
        // Increment the ID counter and assign the new
        // value to this prompt.
        // The prefix increment operator (++variable)
        // increments the value BEFORE returning it.
        // First prompt:  1
        // Second prompt: 2
        // Third prompt:  3
        const id = ++nextId.current;
        // Store this Promise's resolve function in the Map.
        // We will retrieve it later when the corresponding
        // prompt window is closed.
        // The unique ID connects the visible window to
        // its original Promise.
        pending.current.set(id, resolve);
        // Add the new prompt object to the existing array.
        // The functional state update receives the most
        // recent version of the prompts array.
        // The spread operator copies all existing prompts,
        // then appends the newly created prompt.
        // We create a new array instead of modifying the
        // existing state directly.
        setPrompts(old => [
          ...old,
          {
            id,
            message,
            defaultValue,
            title
          }
        ]);
        // The state update causes React to re-render.
        // A new RetroWindow component will then appear.
        // The Promise remains unresolved until finish()
        // is called with this prompt's ID.
      });
    },
    // An empty dependency array means React preserves
    // this function between renders.
    // The function uses stable state setters and refs,
    // so it does not need to be recreated when state changes.
    []
  );

  /* -------------------------------------------------------
     FINISH AND REMOVE A PROMPT
     ------------------------------------------------------- */
  // This function is called when a prompt window finishes
  // closing.
  // id:
  //   Identifies which prompt is being closed.
  // result:
  //   The text entered by the user, or null if canceled.
  const finish = useCallback((id, result) => {
    // Retrieve the Promise's resolve function using
    // the unique ID of the prompt being closed.
    const resolve = pending.current.get(id);
    // Remove the resolve function from the Map.
    // The Promise is no longer needed after this prompt
    // has finished.
    // This prevents unused references from accumulating
    // in memory.
    pending.current.delete(id);
    // Remove the corresponding prompt from React state.
    // Array.filter() creates a new array containing only
    // prompts whose IDs do not match the closing prompt.
    // React will then unmount the removed RetroWindow.
    setPrompts(old => old.filter(p => p.id !== id));
    // Resolve the original Promise with the user's result.
    // The optional chaining operator (?.) ensures the
    // function is only called if it actually exists.
    // This is equivalent to:
    // if (resolve) {
    //   resolve(result);
    // }
    // Any function awaiting retroPrompt() can now continue
    // executing with the returned result.
    resolve?.(result);
  }, []);
  /* -------------------------------------------------------
     PROVIDER CLEANUP
     ------------------------------------------------------- */
  // Register a cleanup function for when the provider
  // is unmounted.
  // The outer arrow function is the effect.
  // The inner arrow function is the cleanup function.
  // This is important if the provider is removed while
  // one or more prompt windows are still open.
  useEffect(() => {
    return () => {
      // Resolve every remaining pending Promise with null.
      // This treats every unfinished prompt as canceled.
      // Without this cleanup, functions awaiting these
      // prompts could remain suspended indefinitely.
      pending.current.forEach(resolve => resolve(null));
      // Remove all entries from the Map after resolving
      // the remaining Promises.
      pending.current.clear();
    };
  }, []);
  /* -------------------------------------------------------
     RENDER THE PROVIDER AND ACTIVE PROMPT WINDOWS
     ------------------------------------------------------- */
  return (
    // A React Fragment groups elements without adding
    // an unnecessary HTML element to the DOM.
    <>
      {/* Supply the retroPrompt function to every
          descendant component through React Context. */}
      <PromptContext.Provider value={retroPrompt}>
        {/* Render the application's normal content. */}
        {children}
        {/* Loop through every currently active prompt
            and create a RetroWindow for each one. */}
        {prompts.map(p => (
          <RetroWindow
            // React uses the key to identify each window
            // between renders.
            key={p.id}
            // Spread every property from the prompt object
            // into the RetroWindow component.
            // Equivalent to:
            // id={p.id}
            // message={p.message}
            // defaultValue={p.defaultValue}
            // title={p.title}
            {...p}
            // Determine the window's index within the
            // prompts array.
            // This is used to vertically stack minimized
            // windows near the bottom of the screen.
            dockIndex={prompts.indexOf(p)}
            // Pass the finish function so the window can
            // notify the provider when it closes.
            finish={finish}
          />
        ))}
      </PromptContext.Provider>
    </>
  );
}
/* =========================================================
   4. INDIVIDUAL RETRO WINDOW COMPONENT
   ========================================================= */
// Each RetroWindow represents a single independent
// prompt window.
// Props:
// id:
//   Unique identifier for this window.
// message:
//   Question displayed above the input.
// defaultValue:
//   Initial input text.
// title:
//   Text displayed in the title bar.
// dockIndex:
//   Position used when the window is minimized.
// finish:
//   Provider function responsible for resolving the
//   Promise and removing this window.
function RetroWindow({
  id,
  message,
  defaultValue,
  title,
  dockIndex,
  finish
}) {
  /* -------------------------------------------------------
     WINDOW STATE
     ------------------------------------------------------- */
  // Store the current text entered into the input field.
  // The initial value comes from the defaultValue prop.
  // Updating this state causes React to update the
  // displayed input value.
  const [value, setValue] = useState(defaultValue);
  // Store the window's current screen coordinates.
  // x represents the horizontal distance from the
  // left edge of the viewport.
  // y represents the vertical distance from the
  // top edge of the viewport.
  // These values are measured in CSS pixels.
  const [position, setPosition] = useState({
    x: 0,
    y: 0
  });
  // Track whether the window is currently minimized.
  // false = normal window
  // true  = minimized window
  const [minimized, setMinimized] = useState(false);
  // Track whether the window is currently performing its closing animation.
  // This state is used to conditionally apply a CSS animation class.
  const [closing, setClosing] = useState(false);
  /* -------------------------------------------------------
     WINDOW REFERENCES
     ------------------------------------------------------- */
  // Reference to the actual HTML section element representing the prompt window.
  // Used to measure the window's width and height.
  const win = useRef(null);
  // Reference to the actual HTML input element.
  // Used to automatically focus the input and select its contents when the window opens.
  const input = useRef(null);
  // Store information about the current dragging operation.
  // null means the window is not being dragged.
  // During dragging, this stores an object containing
  // the offset between the pointer and the window's top-left corner.
  // Example:
  // {
  //   x: 120,
  //   y: 15
  // }
  // A ref is used because changing the drag offset does not itself need to cause a re-render.
  const drag = useRef(null);
  // Prevent the close function from executing multiple times.
  // For example, the user might double-click OK while the closing animation is still running.
  // A ref changes immediately, unlike a state update which is scheduled by React.
  const closed = useRef(false);
  // Store the ID returned by setTimeout().
  // This allows us to cancel the closing timer if the component is unexpectedly unmounted.
  const timer = useRef(null);
  /* -------------------------------------------------------
     ACCESSIBILITY IDS
     ------------------------------------------------------- */
  // useId generates an ID that is stable across renders and suitable for accessibility relationships.
  // This ID connects the input field to its label.
  const labelId = useId();
  // This ID connects the dialog to its title bar text.
  // Screen readers can use this relationship to determine the accessible name of the dialog.
  const titleId = useId();
  /* -------------------------------------------------------
     CENTER THE WINDOW WHEN IT FIRST OPENS
     ------------------------------------------------------- */
  // useLayoutEffect runs after React updates the DOM but before the browser paints the updated interface.
  // This allows us to measure the actual window dimensions and position the window before the user sees it.
  // Using useEffect instead could cause the window to briefly appear at (0, 0) before moving to the center.
  useLayoutEffect(() => {
    setPosition({
      // Calculate the horizontal center position.
      // window.innerWidth:
      //   Width of the browser's viewport.
      // win.current.offsetWidth:
      //   Actual rendered width of the prompt window.
      // Formula:
      // x = (viewportWidth - windowWidth) / 2
      // Math.max(0, ...) prevents the initial position from becoming negative if the window is wider
      // than the viewport.
      x: Math.max(
        0,
        (window.innerWidth - win.current.offsetWidth) / 2
      ),
      // Calculate the vertical center position.
      // Formula:
      // y = (viewportHeight - windowHeight) / 2
      y: Math.max(
        0,
        (window.innerHeight - win.current.offsetHeight) / 2
      )
    });
    // Automatically give keyboard focus to the input.
    // The user can immediately start typing without having to click inside the input field.
    input.current.focus();
    // Select all existing text inside the input.
    // If a default value was supplied, the user can immediately replace it by typing.
    input.current.select();
  }, []);
  // The empty dependency array means this positioning logic runs on mount rather than every state update.
  // Otherwise, the window could continually snap back to the center while the user attempts to drag it.
  /* -------------------------------------------------------
     CLEAN UP THE CLOSING TIMER
     ------------------------------------------------------- */
  // If the window is unmounted before its closing timer finishes, cancel that timer.
  // This prevents an unnecessary delayed function call after the component has already been removed.
  useEffect(() => {
    return () => {
      clearTimeout(timer.current);
    };
  }, []);
  /* =======================================================
     5. WINDOW CLOSING LOGIC
     ======================================================= */
  // Begin closing the window.
  // result will either be:
  // A string:
  //   The user submitted the prompt.
  // null:
  //   The user canceled the prompt.
  function close(result) {
    // If closing has already started, exit immediately.
    // This prevents multiple closing timers from being
    // created for the same window.
    if (closed.current) return;
    // Immediately mark this window as closed.
    // Future calls to close() will now be ignored.
    closed.current = true;
    // Update React state to indicate that the closing
    // animation should begin.
    // This causes the styles.closing CSS class to be
    // added to the window.
    setClosing(true);
    // Wait 120 milliseconds before actually removing the window.
    // This gives the CSS closing animation time to play.
    // Once the timer finishes, call the provider's
    // finish function with this window's ID and result.
    timer.current = setTimeout(() => {
      finish(id, result);
    }, 120);
  }
  /* =======================================================
     6. WINDOW DRAGGING LOGIC
     ======================================================= */
  // This function executes when a pointer is pressed
  // down on the window's title bar.
  // Pointer events support mouse, touch, and pen input.
  function startDrag(e) {
    // Do not begin dragging if:
    // 1. The window is minimized.
    // 2. The window is currently closing.
    // 3. The pointer button is not the primary button.
    // 4. The user clicked a button inside the title bar.
    // For a mouse:
    // e.button === 0 means left mouse button.
    // e.button === 1 means middle mouse button.
    // e.button === 2 means right mouse button.
    // closest('button') searches the clicked element
    // and its ancestors for a button element.
    // This prevents clicking Minimize or Close from
    // accidentally starting a dragging operation.
    if (
      minimized ||
      closing ||
      e.button !== 0 ||
      e.target.closest('button')
    ) {
      return;
    }
    // Calculate the offset between the pointer's position
    // and the window's top-left corner.
    // e.clientX:
    //   Pointer's horizontal viewport coordinate.
    // e.clientY:
    //   Pointer's vertical viewport coordinate.
    // position.x:
    //   Window's current horizontal coordinate.
    // position.y:
    //   Window's current vertical coordinate.
    // Saving this offset prevents the window from snapping
    // its top-left corner directly to the pointer.
    drag.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    };
    // Capture the pointer on the title bar.
    // e.currentTarget refers to the element on which
    // the event handler was registered.
    // e.pointerId uniquely identifies the active pointer.
    // Pointer capture allows the title bar to continue
    // receiving pointer events even if the pointer moves
    // outside the title bar during dragging.
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  /* -------------------------------------------------------
     MOVE THE WINDOW WHILE DRAGGING
     ------------------------------------------------------- */
  // This function executes whenever the pointer moves
  // over or is captured by the title bar.
  function moveDrag(e) {
    // If drag.current is null, the user is not currently
    // dragging the window.
    // Exit without updating the window's position.
    if (!drag.current) return;
    // Calculate the window's new position by subtracting
    // the previously saved offset from the pointer's
    // current position.
    // This preserves the original point at which the
    // user grabbed the title bar.
    // Formula:
    // windowX = pointerX - dragOffsetX
    // windowY = pointerY - dragOffsetY
    // Updating position state causes React to re-render
    // the window at its new coordinates.
    setPosition({
      x: e.clientX - drag.current.x,
      y: e.clientY - drag.current.y
    });
  }
  /* =======================================================
     7. RENDER THE WINDOW
     ======================================================= */
  return (
    <section
      // Connect the actual HTML section element to
      // the win ref so we can measure its dimensions.
      ref={win}
      // Tell assistive technologies that this element
      // represents a dialog window.
      role="dialog"
      // Associate the dialog with the title bar text.
      // Screen readers can use the referenced element
      // as the accessible name of the dialog.
      aria-labelledby={titleId}
      // Dynamically construct the CSS class names.
      // styles.window is always applied.
      // styles.closing is only applied while closing.
      // styles.minimized is only applied while minimized.
      // Template literals allow JavaScript expressions
      // to be inserted into a string using ${...}.
      className={`
        ${styles.window}
        ${closing ? styles.closing : ''}
        ${minimized ? styles.minimized : ''}
      `}
      // Apply inline positioning styles.
      // When minimized:
      // Position the window near the bottom-left corner.
      // Each additional dock index adds 28 pixels of vertical separation.
      // When restored:
      // Position the window using its saved x and y coordinates.
      // React automatically interprets these numerical
      // positioning values as pixels.
      style={
        minimized
          ? {
              bottom: 8 + dockIndex * 28,
              left: 8
            }
          : {
              left: position.x,
              top: position.y
            }
      }
      // Listen for keyboard events occurring inside the window.
      // Keyboard events from child elements bubble up to this section.
      // Pressing Escape cancels the prompt.
      onKeyDown={e => {
        if (e.key === 'Escape') {
          close(null);
        }
      }}
    >
      {/* ===================================================
          8. WINDOW TITLE BAR
          =================================================== */}
      <div
        className={styles.titleBar}
        // Begin dragging when the pointer is pressed down on the title bar.
        onPointerDown={startDrag}
        // Update the window position whenever the active pointer moves.
        onPointerMove={moveDrag}
        // Stop dragging when the pointer is released.
        // Setting drag.current to null causes moveDrag()
        // to ignore subsequent pointer movements.
        onPointerUp={() => drag.current = null}
        // Stop dragging if the browser cancels the pointer interaction.
        // This can happen during certain touch gestures or browser-level interruptions.
        onPointerCancel={() => drag.current = null}
        // Stop dragging if the title bar loses its
        // pointer capture for any reason.
        onLostPointerCapture={() => drag.current = null}
      >
        {/* Display the window title.
            The ID connects this element to the dialog's
            aria-labelledby attribute. */}
        <span id={titleId}>
          {title}
        </span>
        {/* Container holding the window control buttons. */}
        <div className={styles.controls}>
          {/* ---------------------------------------------
              MINIMIZE / RESTORE BUTTON
              --------------------------------------------- */}
          <button
            className={styles.titleButton}
            // Display a different tooltip depending
            // on whether the window is minimized.
            title={minimized ? 'Restore' : 'Minimize'}
            // Provide an accessible description of
            // the button's current action.
            aria-label={minimized ? 'Restore' : 'Minimize'}
            // Toggle the minimized state.
            // The functional state update receives
            // the previous boolean value.
            // !false becomes true.
            // !true becomes false.
            onClick={() => setMinimized(v => !v)}
          >
            {/* Display a square when minimized and
                an underscore when the window is restored. */}
            {minimized ? '□' : '_'}
          </button>
          {/* ---------------------------------------------
              CLOSE BUTTON
              --------------------------------------------- */}
          <button
            className={styles.titleButton}
            // Tooltip displayed when hovering.
            title="Close"
            // Accessible name for screen readers.
            aria-label="Close"
            // Close the window and resolve the
            // Promise with null.
            onClick={() => close(null)}
          >
            X
          </button>
        </div>
      </div>
      {/* ===================================================
          9. WINDOW BODY AND INPUT FORM
          =================================================== */}
      <form
        className={styles.body}
        // Execute this function whenever the form is submitted.
        // Submission occurs when the user clicks
        // the OK button or submits using Enter.
        onSubmit={e => {
          // Prevent the browser's default form behavior.
          // Normally, submitting an HTML form may cause
          // navigation or a page reload.
          e.preventDefault();
          // Close the window and return the current
          // input value to the original Promise.
          close(value);
        }}
      >
        {/* Display the prompt's message above the input.
            htmlFor connects this label to the input
            element with the matching ID. */}
        <label htmlFor={labelId}>
          {message}
        </label>
        {/* -----------------------------------------------
            TEXT INPUT
            ----------------------------------------------- */}
        <input
          // Unique ID associated with the label.
          id={labelId}
          // Store a reference to the actual DOM element.
          // This allows useLayoutEffect to call
          // focus() and select().
          ref={input}
          // Apply the retro input field styling.
          className={styles.input}
          // This is a controlled React input.
          // Its displayed text is determined by
          // the value state variable.
          value={value}
          // Whenever the user types, retrieve the
          // updated text from the input element and
          // store it in React state.
          // React then re-renders the input using
          // the updated state value.
          onChange={e => setValue(e.target.value)}
        />
        {/* ===============================================
            10. FORM ACTION BUTTONS
            =============================================== */}
        <div className={styles.buttons}>
          {/* OK BUTTON
              type="submit" triggers the form's
              onSubmit event handler. */}
          <button
            className={styles.button}
            type="submit"
          >
            OK
          </button>
          {/* CANCEL BUTTON
              type="button" prevents this button from
              automatically submitting the form. */}
          <button
            className={styles.button}
            type="button"
            // Cancel the prompt and return null.
            onClick={() => close(null)}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}