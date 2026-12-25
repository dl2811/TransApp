/**
 * The text in the stream of a language model, whoever made it. Clients wrap every few letters of an answer
 * in an object of their own; these objects are known by their shape, so no client has to be installed.
 */

const isText = (x) => typeof x === 'string';

/** The text of a list of parts, without the thoughts of the model. */
function textOfParts(content) {
  if (isText(content)) return content;
  if (!Array.isArray(content)) return '';
  return content.map((part) => (isText(part) ? part : !part?.thought && isText(part?.text) ? part.text : '')).join('');
}

/**
 * What went wrong, if this piece says so. Many clients do not fail when the key is wrong or the model is
 * overloaded, they only mention it in the stream: without this there would be silence and no reason for it.
 */
function errorIn({ type, event_type: event, error, errorText, message, response, status, interaction }) {
  if (type === 'response.failed') error = response?.error; // OpenAI, responses
  else if (event && (status ?? interaction?.status) === 'failed') error ??= 'the interaction failed'; // Gemini
  else if (type !== 'error' && event !== 'error' && (!error || isText(type))) return null;
  if (error instanceof Error) return error; // Vercel AI SDK
  const reason = [errorText, error, error?.message, message].find(isText) ?? 'it gave no reason';
  return new Error(`The language model reported an error: ${reason}`, { cause: error });
}

/** What LangChain calls its messages. Of these only what the model says is read, not what a tool or the user has said. */
const SPOKEN = ['ai', 'AIMessage', 'AIMessageChunk'];
const UNSPOKEN = ['human', 'tool', 'system', 'function', 'remove', 'HumanMessage', 'HumanMessageChunk', 'ToolMessage',
  'ToolMessageChunk', 'SystemMessage', 'SystemMessageChunk', 'FunctionMessage', 'FunctionMessageChunk', 'RemoveMessage'];

/** A message with what is known about it, as LangGraph gives them with streamMode "messages". */
const isPair = (x) => x.length === 2 && x.every((part) => part !== null && typeof part === 'object' && !Array.isArray(part))
  && [x[0].type, x[0]._getType?.(), x[0].id?.at?.(-1)].some((kind) => SPOKEN.includes(kind) || UNSPOKEN.includes(kind));

/** The new text in one piece of a stream, '' if it carries none. */
export function textOf(piece) {
  if (piece === null || piece === undefined) return '';
  if (isText(piece)) return piece;
  if (Array.isArray(piece) && isPair(piece)) return textOf(piece[0]); // LangGraph
  if (piece.lc === 1 && piece.kwargs) { // a message of LangChain after JSON.stringify
    return SPOKEN.includes(piece.id?.at?.(-1)) ? textOfParts(piece.kwargs.content) : '';
  }
  // Before version 1 the messages of LangChain tell their type only when they are asked.
  const kind = piece.type ?? piece._getType?.();
  if (SPOKEN.includes(kind)) return textOfParts(piece.content);
  if (UNSPOKEN.includes(kind)) return '';
  const error = errorIn(piece);
  if (error) throw error;
  const { type, event_type: event, choices, candidates, delta } = piece;
  if (['response.output_text.delta', 'response.refusal.delta', 'content.delta', 'refusal.delta'].includes(type)) return isText(delta) ? delta : ''; // OpenAI
  if (type === 'content-delta') return textOfParts(delta?.message?.content?.text); // Cohere
  if (type === 'content_block_delta') return delta?.type === 'text_delta' ? delta.text ?? '' : ''; // Anthropic
  if (type === 'text-delta') return [piece.text, piece.textDelta, delta].find(isText) ?? ''; // Vercel AI SDK, fullStream
  if (Array.isArray(choices)) { // OpenAI and compatible
    const [first] = choices;
    return textOfParts(first?.delta?.content) || textOfParts(first?.delta?.refusal) || textOfParts(first?.text);
  }
  if (Array.isArray(candidates)) return textOfParts(candidates[0]?.content?.parts); // Gemini
  if (isText(event)) return delta?.type === 'text' ? delta.text ?? '' : ''; // Gemini, interactions
  if (isText(type)) return ''; // an event about something else
  if (typeof piece.text === 'function') return textOf(piece.text());
  if (isText(piece.text)) return piece.text;
  if (isText(piece.message?.content)) return piece.message.content; // Ollama, chat
  if (isText(piece.response)) return piece.response; // Ollama, generate; Cloudflare Workers AI
  if (isText(piece.content) || Array.isArray(piece.content)) return textOfParts(piece.content); // LangChain before version 1
  if (typeof piece === 'object' && 'text' in piece) return ''; // Gemini, a chunk without text
  throw new TypeError('There is no text in this piece of the stream that ViVut knows. Give it the stream of a language ' +
    `model as it is, or an iterable of strings. The piece has: ${Object.keys(piece).slice(0, 8).join(', ') || typeof piece}`);
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`The stream of the language model has broken off, or it is no JSON: ${text.length > 80 ? `${text.slice(0, 80)}...` : text}`, { cause: error });
  }
}

/** The pieces in what comes over the network: server-sent events, or an object of JSON on every line. */
class Lines {
  #rest = '';
  #event = '';
  #more = false; // the event has had a line of data

  *take(text) {
    const lines = (this.#rest + text).split(/\r?\n/);
    this.#rest = lines.pop();
    for (const line of lines) {
      if (line[0] === '{') yield parse(line);
      else if (!line) [this.#event, this.#more] = ['', false];
      else {
        const [, field, value] = /^(\w+): ?(.*)/.exec(line) ?? [];
        if (field === 'event') this.#event = value;
        else if (field === 'data' && value !== '[DONE]') yield* this.#data(value);
      }
    }
  }

  *#data(value) {
    let piece = value;
    if (value[0] === '{') piece = parse(value);
    else if (/^".*"$/.test(value)) { // text as JSON, as many servers send it because of its line breaks
      try { piece = JSON.parse(value); } catch { /* it was a quotation */ }
    }
    if (this.#event === 'error') yield { type: 'error', ...(isText(piece) ? { message: piece } : piece) };
    else {
      if (this.#more && isText(piece)) yield '\n';
      yield piece;
    }
    this.#more = true;
  }
}

/** What people give by mistake, and what to do about it. */
function wrong(source) {
  if (source === null || typeof source !== 'object') return `${source === null ? 'null' : typeof source}`;
  const names = Object.keys(source).slice(0, 5).join(', ');
  return names ? `an object with ${names}. If this is the whole answer of a language model, ask it for a stream or give only the text` : 'an empty object';
}

/** How events and lines of JSON begin, if nobody says that it is some: the body of an answer without its headers. */
const NETWORK = /^(?:event: ?[\w.]+\r?\n|(?:data|id): ?\S|:[^\n]*\n\r?\n|\{\s*")/;

const canLoop = (x) => x && typeof x === 'object' && (x[Symbol.asyncIterator] || x[Symbol.iterator] || x.getReader);

/** Whatever brings text piece by piece, as an iterable of texts. `stop()` ends it at once. */
export class Texts {
  #source;
  #reader = null;
  #iterator = null;
  #lines = null; // what takes an answer over the network apart
  #over = false; // it has ended, or nobody wants more of it

  /** `source` may also be the promise of one: `fetch(...)` as it is, for example. */
  constructor(source) {
    if (typeof source?.then === 'function') {
      this.#source = source;
      return;
    }
    if (source instanceof Uint8Array) source = [source]; // a file that was read without its encoding
    if (source?.body && typeof source.headers?.get === 'function') { // the answer of `fetch`
      if (source.ok === false) throw new Error(`The language model answered ${source.status} ${source.statusText ?? ''}`.trim());
      const kind = source.headers.get('content-type') ?? '';
      if (/^(application\/json|text\/html)\b/.test(kind)) {
        throw new TypeError(`The server answered with ${kind}. ViVut can read plain text, server-sent events and JSON line by line: ${kind[0] === 't' ? 'is the address right?' : 'ask the language model for a stream, or give only the text.'}`);
      }
      if (/event-stream|ndjson|jsonl/.test(kind)) this.#lines = new Lines();
      source = source.body;
    } else if (canLoop(source?.textStream)) source = source.fullStream ?? source.textStream; // Vercel AI SDK; only the full one tells of errors
    else if (!canLoop(source) && canLoop(source?.stream)) source = source.stream; // Gemini, the older client
    if (!canLoop(source)) throw new TypeError(`ViVut can read a string, an iterable of strings or the stream of a language model, not ${wrong(source)}.`);
    this.#source = source;
  }

  /** The pieces as they come, bytes as text. */
  async *#pieces() {
    const decoder = new TextDecoder();
    let first = true;
    const text = (piece) => {
      const words = piece instanceof Uint8Array ? decoder.decode(piece, { stream: true }) : piece;
      if (first && words) {
        if (isText(words) && NETWORK.test(words)) this.#lines ??= new Lines();
        first = false;
      }
      return words;
    };
    if (this.#source.getReader) { // not every browser can loop over a web stream
      this.#reader = this.#source.getReader();
      for (let next; !(next = await this.#reader.read()).done;) yield text(next.value);
    } else {
      this.#iterator = this.#source[Symbol.asyncIterator]?.() ?? this.#source[Symbol.iterator]();
      for (let next; !(next = await this.#iterator.next()).done;) yield text(await next.value);
    }
    this.#over = true;
    yield decoder.decode() + (this.#lines ? '\n' : ''); // the last line may have no end
  }

  async *[Symbol.asyncIterator]() {
    if (this.#source.then) {
      const source = await this.#source;
      if (this.#over) return; // see stop()
      if (typeof source === 'string') {
        yield source;
        return;
      }
      this.#source = new Texts(source);
      yield* this.#source;
      return;
    }
    for await (const piece of this.#pieces()) {
      for (const part of this.#lines && isText(piece) ? this.#lines.take(piece) : [piece]) {
        const text = textOf(part);
        if (text) yield text;
      }
    }
  }

  /** Nobody wants more of it, or any of it: the language model may stop writing, too. */
  stop() {
    if (this.#over) return;
    this.#over = true;
    if (this.#source instanceof Texts) {
      this.#source.stop();
      return;
    }
    if (this.#source.then) { // nothing has come yet: it is freed when it comes
      this.#source.then((source) => typeof source === 'string' || new Texts(source).stop()).catch(() => {});
      return;
    }
    const source = this.#source, quietly = (f) => { try { f()?.catch?.(() => {}); } catch { /* it had ended */ } };
    if (source.getReader) quietly(() => (this.#reader ?? source).cancel());
    else {
      quietly(() => source.controller?.abort?.()); // clients of OpenAI and Anthropic
      quietly(() => (this.#iterator ?? source).return?.());
    }
  }
}
