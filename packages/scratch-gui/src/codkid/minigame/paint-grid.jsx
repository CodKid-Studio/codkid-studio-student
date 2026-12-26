/**
 * Warm-up mini-game "Paint the Grid" (M-14), the digital "Be a Computer" worksheets.
 *
 *   be-a-computer       read the commands, tap the cells they paint
 *   lets-program        see the picture, make the commands, run them
 *   programming-battle  the same, with the time: few commands win
 *
 * The answers are checked here. Nothing is sent.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import Icon from '../brand/icon.jsx';
import SectionTitle from '../brand/section-title.jsx';
import LessonScreen from '../screens/lesson-screen.jsx';
import Grid from './grid.jsx';
import {COMMANDS, START, isSamePicture, step} from './grid-program';
import styles from './paint-grid.css';

const MODE_READ = 'be-a-computer';
const MODE_BATTLE = 'programming-battle';

const STEP_MS = 350;
const MAX_COMMANDS = 60;

const RESULT_RIGHT = 'right';
const RESULT_WRONG = 'wrong';

const describe = 'Mini-game Paint the Grid (CodKid)';
const messages = defineMessages({
    title: {id: 'codkid.paintGrid.title', defaultMessage: 'Paint the Grid', description: describe},
    number: {id: 'codkid.paintGrid.number', defaultMessage: 'No.{number} of {total}', description: describe},
    start: {id: 'codkid.paintGrid.start', defaultMessage: 'Start from', description: describe},
    tap: {id: 'codkid.paintGrid.tap', defaultMessage: 'Tap the cells to paint.', description: describe},
    make: {id: 'codkid.paintGrid.make', defaultMessage: 'Make this picture.', description: describe},
    few: {id: 'codkid.paintGrid.few', defaultMessage: 'Use few commands!', description: describe},
    program: {id: 'codkid.paintGrid.program', defaultMessage: 'My program: {count}', description: describe},
    left: {id: 'codkid.paintGrid.left', defaultMessage: 'go left', description: describe},
    right: {id: 'codkid.paintGrid.right', defaultMessage: 'go right', description: describe},
    up: {id: 'codkid.paintGrid.up', defaultMessage: 'go up', description: describe},
    down: {id: 'codkid.paintGrid.down', defaultMessage: 'go down', description: describe},
    draw: {id: 'codkid.paintGrid.draw', defaultMessage: 'draw', description: describe},
    check: {id: 'codkid.paintGrid.check', defaultMessage: 'Check', description: describe},
    run: {id: 'codkid.paintGrid.run', defaultMessage: 'Run', description: describe},
    undo: {id: 'codkid.paintGrid.undo', defaultMessage: 'Undo', description: describe},
    clear: {id: 'codkid.paintGrid.clear', defaultMessage: 'Clear', description: describe},
    yes: {id: 'codkid.paintGrid.yes', defaultMessage: 'Yes! That is right.', description: describe},
    no: {id: 'codkid.paintGrid.no', defaultMessage: 'Not yet. Try again.', description: describe},
    score: {
        id: 'codkid.paintGrid.score',
        defaultMessage: '{count} commands, {seconds} seconds',
        description: describe
    },
    next: {id: 'codkid.paintGrid.next', defaultMessage: 'Next', description: describe},
    allDone: {id: 'codkid.paintGrid.allDone', defaultMessage: 'All done!', description: describe},
    wait: {id: 'codkid.paintGrid.wait', defaultMessage: 'Wait for your teacher.', description: describe}
});

const newProblem = () => ({
    pen: START, // while and after a run
    program: [],
    result: null,
    running: false,
    seconds: 0,
    startedAt: Date.now(),
    tapped: [] // be-a-computer: the cells the child painted
});

class PaintGrid extends React.Component {
    constructor (props) {
        super(props);
        this.state = {current: 0, ...newProblem()};
        this.timer = null;
        this.handleCell = this.handleCell.bind(this);
        this.handleCheck = this.handleCheck.bind(this);
        this.handleClear = this.handleClear.bind(this);
        this.handleCommand = this.handleCommand.bind(this);
        this.handleNext = this.handleNext.bind(this);
        this.handleRun = this.handleRun.bind(this);
        this.handleUndo = this.handleUndo.bind(this);
    }
    componentWillUnmount () {
        clearTimeout(this.timer);
    }
    finish (painted) {
        const right = isSamePicture(painted, this.props.data.problems[this.state.current].cells);
        this.setState(({startedAt}) => ({
            result: right ? RESULT_RIGHT : RESULT_WRONG,
            running: false,
            seconds: Math.round((Date.now() - startedAt) / 1000)
        }));
    }
    handleCell (e) {
        const cell = Number(e.currentTarget.getAttribute('data-cell'));
        this.setState(({result, tapped}) => (result === RESULT_RIGHT ? null : {
            result: null,
            tapped: tapped.includes(cell) ? tapped.filter(c => c !== cell) : [...tapped, cell]
        }));
    }
    handleCheck () {
        this.finish(this.state.tapped);
    }
    // Changing the program puts the pen back on the star.
    changeProgram (change) {
        this.setState(({program}) => ({pen: START, program: change(program), result: null}));
    }
    handleCommand (e) {
        const command = e.currentTarget.getAttribute('data-command');
        this.changeProgram(program => [...program, command].slice(0, MAX_COMMANDS));
    }
    handleUndo () {
        this.changeProgram(program => program.slice(0, -1));
    }
    handleClear () {
        this.changeProgram(() => []);
    }
    handleRun () {
        const {program} = this.state;
        const {size} = this.props.data;
        this.setState({pen: START, result: null, running: true});
        const runFrom = index => {
            this.timer = setTimeout(() => {
                if (index === program.length) {
                    this.finish(this.state.pen.painted);
                    return;
                }
                this.setState(({pen}) => ({pen: step(pen, program[index], size)}));
                runFrom(index + 1);
            }, this.props.stepMs);
        };
        runFrom(0);
    }
    handleNext () {
        this.setState(({current}) => ({current: current + 1, ...newProblem()}));
    }
    renderText (key, values) {
        return (
            <FormattedMessage
                {...messages[key]}
                values={values}
            />
        );
    }
    renderResult () {
        const {program, result, seconds} = this.state;
        const isBattle = this.props.data.mode === MODE_BATTLE;
        return (
            <div
                aria-live="polite"
                className={styles.result}
                data-result={result}
            >
                {result ? (
                    <p className={styles.verdict}>
                        <Icon name={result === RESULT_RIGHT ? 'check' : 'cross'} />{' '}
                        {this.renderText(result === RESULT_RIGHT ? 'yes' : 'no')}
                    </p>
                ) : null}
                {result === RESULT_RIGHT && isBattle ? (
                    <p>{this.renderText('score', {count: program.length, seconds})}</p>
                ) : null}
                {result === RESULT_RIGHT ? (
                    <button
                        className={styles.mainButton}
                        type="button"
                        onClick={this.handleNext}
                    >
                        {this.renderText('next')}
                        <Icon name="right" />
                    </button>
                ) : null}
            </div>
        );
    }
    renderStart () {
        return <p className={styles.start}>{this.renderText('start')}{' '}<Icon name="star" /></p>;
    }
    renderCommands (commands) {
        return (
            <ol className={styles.program}>
                {commands.map((command, index) => (
                    <li
                        className={styles.tile}
                        key={index}
                    ><Icon name={command} /></li>
                ))}
            </ol>
        );
    }
    renderRead (problem) {
        const {result, tapped} = this.state;
        return (
            <div className={styles.columns}>
                <div className={styles.column}>
                    <p>{this.renderText('tap')}</p>
                    <Grid
                        label="My picture"
                        painted={tapped}
                        size={this.props.data.size}
                        onTap={this.handleCell}
                    />
                </div>
                <div className={styles.column}>
                    <ul className={styles.rule}>
                        {COMMANDS.map(command => (
                            <li key={command}>
                                <span className={styles.tile}><Icon name={command} /></span>
                                {this.renderText(command)}
                            </li>
                        ))}
                    </ul>
                    {this.renderStart()}
                    {this.renderCommands(problem.commands)}
                    {result === RESULT_RIGHT ? null : (
                        <button
                            className={styles.mainButton}
                            data-action="check"
                            disabled={!tapped.length}
                            type="button"
                            onClick={this.handleCheck}
                        >{this.renderText('check')}</button>
                    )}
                    {this.renderResult()}
                </div>
            </div>
        );
    }
    renderProgram (problem) {
        const {pen, program, running} = this.state;
        const {mode, size} = this.props.data;
        const isEmpty = !program.length;
        return (
            <div className={styles.columns}>
                <div className={styles.pictures}>
                    <div className={styles.column}>
                        <p>{this.renderText('make')}</p>
                        <Grid
                            label="Picture to make"
                            painted={problem.cells}
                            size={size}
                        />
                        {mode === MODE_BATTLE ? <p className={styles.few}>{this.renderText('few')}</p> : null}
                    </div>
                    <div className={styles.column}>
                        <p>{this.renderText('program', {count: program.length})}</p>
                        <Grid
                            label="My picture"
                            painted={pen.painted}
                            pen={pen.cell}
                            size={size}
                        />
                    </div>
                </div>
                <div className={styles.column}>
                    <div className={styles.commands}>
                        {COMMANDS.map(command => (
                            <button
                                className={styles.command}
                                data-command={command}
                                disabled={running || program.length >= MAX_COMMANDS}
                                key={command}
                                type="button"
                                onClick={this.handleCommand}
                            >
                                <Icon name={command} />
                                <span className={styles.commandName}>{this.renderText(command)}</span>
                            </button>
                        ))}
                    </div>
                    {this.renderStart()}
                    {this.renderCommands(program)}
                    <div className={styles.actions}>
                        <button
                            className={styles.mainButton}
                            data-action="run"
                            disabled={isEmpty || running}
                            type="button"
                            onClick={this.handleRun}
                        >
                            <Icon name="play" />
                            {this.renderText('run')}
                        </button>
                        <button
                            className={styles.button}
                            data-action="undo"
                            disabled={isEmpty || running}
                            type="button"
                            onClick={this.handleUndo}
                        >{this.renderText('undo')}</button>
                        <button
                            className={styles.button}
                            data-action="clear"
                            disabled={isEmpty || running}
                            type="button"
                            onClick={this.handleClear}
                        >{this.renderText('clear')}</button>
                    </div>
                    {this.renderResult()}
                </div>
            </div>
        );
    }
    render () {
        const {mode, problems} = this.props.data;
        const {current} = this.state;
        const problem = problems[current];
        if (!problem) {
            return (
                <LessonScreen title={this.renderText('allDone')}>
                    <p className={styles.wait}>{this.renderText('wait')}</p>
                </LessonScreen>
            );
        }
        return (
            <LessonScreen title={this.renderText('title')}>
                <SectionTitle>
                    {this.renderText('number', {number: current + 1, total: problems.length})}
                </SectionTitle>
                {mode === MODE_READ ? this.renderRead(problem) : this.renderProgram(problem)}
            </LessonScreen>
        );
    }
}

PaintGrid.propTypes = {
    data: PropTypes.shape({
        mode: PropTypes.oneOf([MODE_READ, 'lets-program', MODE_BATTLE]).isRequired,
        problems: PropTypes.arrayOf(PropTypes.shape({
            cells: PropTypes.arrayOf(PropTypes.number).isRequired, // the black cells of the finished picture
            commands: PropTypes.arrayOf(PropTypes.oneOf(COMMANDS)).isRequired
        })).isRequired,
        size: PropTypes.number.isRequired
    }).isRequired,
    stepMs: PropTypes.number
};

PaintGrid.defaultProps = {
    stepMs: STEP_MS
};

export default PaintGrid;
