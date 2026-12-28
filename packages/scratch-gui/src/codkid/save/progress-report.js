/**
 * Tells the API which step the child is on, for the teacher's overview (O-12). Only the current step
 * counts: requests go out one at a time, so an old number never replaces a newer one, and a failed
 * report is tried again with the step of that moment.
 */
import {OFFLINE} from '../api/student-api';

const RETRY_MS = 2000;
const MAX_RETRY_MS = 15000;

// Other answers (session ended, no lesson, …) stay the same when asked again. LessonShell handles
// them and sends the step again when the lesson is back.
const canRetry = ({code, status}) => code === OFFLINE || !status || status === 429 || status >= 500;

class ProgressReport {
    /**
     * @param {object} options - options
     * @param {object} options.api - from createStudentApi()
     * @param {function(): number} options.getStep - the number of finished steps
     * @param {number} [options.retryMs] - wait after the first failed try; doubles up to 15 seconds
     */
    constructor ({api, getStep, retryMs = RETRY_MS}) {
        this.api = api;
        this.getStep = getStep;
        this.retryMs = retryMs;
        this.failures = 0;
        this.needed = false;
        this.sending = false;
        this.stopped = false;
        this.timer = null;
        this.run = this.run.bind(this);
    }
    /** Report the current step now, or right after the request that is on its way. */
    send () {
        this.needed = true;
        this.failures = 0;
        this.run();
    }
    stop () {
        this.stopped = true;
        clearTimeout(this.timer);
    }
    async run () {
        clearTimeout(this.timer);
        if (this.sending) return;
        this.sending = true;
        while (this.needed && !this.stopped) {
            this.needed = false;
            try {
                await this.api.sendProgress(this.getStep());
                this.failures = 0;
            } catch (error) {
                if (this.needed) continue; // asked again in the meantime
                if (canRetry(error) && !this.stopped) {
                    this.needed = true;
                    this.timer = setTimeout(this.run, Math.min(this.retryMs * (2 ** this.failures), MAX_RETRY_MS));
                    this.failures++;
                }
                break;
            }
        }
        this.sending = false;
    }
}

export default ProgressReport;
