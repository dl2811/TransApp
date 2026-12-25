/** Dịch bằng mô hình của Firefox ngay trong WebView ẩn. Mỗi câu mất chưa tới 0,1 giây trên máy tính. */
const pair = { from: 'en', to: 'vi' };
const QUIET = 60000; // không dùng nữa thì trả bộ nhớ

async function bytes(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`Không đọc được ${url}`);
  return new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export class Mozilla {
  #worker = null;
  #ready = null;
  #waiting = new Map();
  #serial = 0;
  #idle = 0;

  constructor(folder) {
    this.folder = folder;
  }

  #call(name, ...args) {
    return new Promise((resolve, reject) => {
      const id = ++this.#serial;
      this.#waiting.set(id, { resolve, reject });
      this.#worker.postMessage({ id, name, args });
    });
  }

  async #load() {
    this.#worker = new Worker(new URL('./mozilla/translator-worker.js', import.meta.url));
    this.#worker.onmessage = ({ data }) => {
      const wait = this.#waiting.get(data.id);
      this.#waiting.delete(data.id);
      if (data.error) wait?.reject(new Error(data.error.message));
      else wait?.resolve(data.result);
    };
    this.#worker.onerror = (event) => this.close(new Error(event.message || 'Bộ dịch Mozilla bị lỗi'));
    const [model, shortlist, vocab] = await Promise.all(['model.gz', 'lex.gz', 'vocab.gz'].map((name) => bytes(`${this.folder}/${name}`)));
    await this.#call('initialize', {});
    await this.#call('loadTranslationModel', pair, { model, shortlist, vocabs: [vocab], qualityModel: null, config: {} });
  }

  async translate(texts) {
    clearTimeout(this.#idle);
    this.#ready ??= this.#load();
    try {
      await this.#ready;
      const answers = await this.#call('translate', { models: [pair], texts: texts.map((text) => ({ text, html: false, qualityScores: false })) });
      return answers.map((a) => a.target.text);
    } catch (error) {
      this.close(error);
      throw error;
    } finally {
      this.#idle = setTimeout(() => this.close(new Error('Bộ dịch đã nghỉ')), QUIET);
    }
  }

  close(reason) {
    this.#worker?.terminate();
    this.#worker = this.#ready = null;
    for (const { reject } of this.#waiting.values()) reject(reason);
    this.#waiting.clear();
  }
}
