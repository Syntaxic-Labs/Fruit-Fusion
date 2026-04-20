import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import Matter from 'matter-js';
import './FruitFusion.css';

const DEFAULT_FRUIT_TYPES = [
  { name: 'Strawberry', radius: 12, score: 2, emoji: '🍓', color: '#ff4d4d' },
  { name: 'Grape', radius: 18, score: 4, emoji: '🍇', color: '#9b59b6' },
  { name: 'Orange', radius: 25, score: 8, emoji: '🍊', color: '#e67e22' },
  { name: 'Peach', radius: 33, score: 16, emoji: '🍑', color: '#ffadad' },
  { name: 'Apple', radius: 42, score: 32, emoji: '🍎', color: '#ff0000' },
  { name: 'Pear', radius: 52, score: 64, emoji: '🍐', color: '#badc58' },
  { name: 'Melon', radius: 65, score: 128, emoji: '🍈', color: '#2ecc71' },
  { name: 'Watermelon', radius: 75, score: 256, emoji: '🍉', color: '#27ae60' },
];

const FruitFusion = forwardRef(({ 
  width = 400, 
  height = 600, 
  onScoreChange, 
  onGameOver,
  fruitTypes = DEFAULT_FRUIT_TYPES,
  dangerLineY = 100,
  gravity = 2.5
}, ref) => {
  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const runnerRef = useRef(null);
  const renderRef = useRef(null);
  
  const [score, setScore] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0); 
  const [nextIndex, setNextIndex] = useState(Math.floor(Math.random() * 3));
  const [gameOver, setGameOver] = useState(false);
  const [mousePos, setMousePos] = useState(width / 2);
  const [bodies, setBodies] = useState([]);
  const [effects, setEffects] = useState([]); 
  const [gameId, setGameId] = useState(0);

  // Refs for event listeners to avoid stale closures
  const gameOverRef = useRef(false);
  const scoreRef = useRef(0);
  const isPausedRef = useRef(false);

  const [isPaused, setIsPaused] = useState(false);

  // Expose methods to external components
  useImperativeHandle(ref, () => ({
    reset: () => {
      resetGame();
    },
    pause: () => {
      if (runnerRef.current) {
        runnerRef.current.enabled = false;
        setIsPaused(true);
        isPausedRef.current = true;
      }
    },
    resume: () => {
      if (runnerRef.current) {
        runnerRef.current.enabled = true;
        setIsPaused(false);
        isPausedRef.current = false;
      }
    },
    spawnFruit: (x, y, index) => {
      if (!engineRef.current || gameOverRef.current || isPausedRef.current) return;
      spawnFruitInternal(engineRef.current, x, y, index);
    }
  }));

  useEffect(() => {
    const engine = Matter.Engine.create({ 
      gravity: { y: gravity },
      enableSleeping: false,
      positionIterations: 6,
      velocityIterations: 6
    });
    engineRef.current = engine;
    const { world } = engine;

    const render = Matter.Render.create({
      element: sceneRef.current,
      engine: engine,
      options: { width, height, wireframes: false, background: 'transparent' }
    });
    renderRef.current = render;

    const wallOptions = { 
      isStatic: true, 
      friction: 0, 
      restitution: 0.1,
      slop: 0 
    };
    
    const ground = Matter.Bodies.rectangle(width / 2, height + 30, width, 60, wallOptions);
    const leftWall = Matter.Bodies.rectangle(-30, height / 2, 60, height, wallOptions);
    const rightWall = Matter.Bodies.rectangle(width + 30, height / 2, 60, height, wallOptions);

    Matter.World.add(world, [ground, leftWall, rightWall]);

    const runner = Matter.Runner.create();
    runnerRef.current = runner;
    Matter.Runner.run(runner, engine);
    Matter.Render.run(render);

    let dangerTimer = null;

    const onAfterUpdate = () => {
      if (gameOverRef.current) return;

      const currentBodies = world.bodies
        .filter(b => !b.isStatic)
        .map(b => {
          if (!b.position) return null;
          
          if (Math.abs(b.velocity.x) < 0.05 && Math.abs(b.velocity.y) < 0.05) {
            Matter.Body.applyForce(b, b.position, { 
              x: (Math.random() - 0.5) * 0.0001, 
              y: 0 
            });
          }

          return {
            id: b.id,
            x: b.position.x,
            y: b.position.y,
            angle: b.angle,
            radius: b.circleRadius,
            emoji: b.fruitEmoji,
            isMerging: b.isMerging,
            inDanger: !b.isNew && (b.position.y - b.circleRadius < dangerLineY)
          };
        }).filter(Boolean);
      
      setBodies(currentBodies);

      const isBreaching = currentBodies.some(b => b.inDanger);
      if (isBreaching) {
        if (!dangerTimer) dangerTimer = Date.now();
        else if (Date.now() - dangerTimer > 2000) {
          gameOverRef.current = true;
          setGameOver(true);
          if (onGameOver) onGameOver(scoreRef.current);
        }
      } else {
        dangerTimer = null;
      }
    };

    const onCollisionStart = (event) => {
      event.pairs.forEach((pair) => {
        const { bodyA, bodyB } = pair;
        if (bodyA.label && bodyB.label && bodyA.label === bodyB.label && bodyA.label !== (fruitTypes.length - 1).toString()) {
          const level = parseInt(bodyA.label);
          const nextLevel = level + 1;

          if (nextLevel < fruitTypes.length) {
            const newX = (bodyA.position.x + bodyB.position.x) / 2;
            const newY = (bodyA.position.y + bodyB.position.y) / 2;

            spawnEffect(newX, newY, fruitTypes[level].color);

            Matter.World.remove(world, [bodyA, bodyB]);
            setScore(s => {
              const newScore = s + fruitTypes[level].score;
              scoreRef.current = newScore;
              if (onScoreChange) onScoreChange(newScore);
              return newScore;
            });
            spawnFruitInternal(engine, newX, newY, nextLevel, true);
          }
        }
      });
    };

    Matter.Events.on(engine, 'afterUpdate', onAfterUpdate);
    Matter.Events.on(engine, 'collisionStart', onCollisionStart);

    return () => {
      Matter.Events.off(engine, 'afterUpdate', onAfterUpdate);
      Matter.Events.off(engine, 'collisionStart', onCollisionStart);
      Matter.Runner.stop(runner);
      Matter.Render.stop(render);
      Matter.World.clear(world);
      Matter.Engine.clear(engine);
      if (render.canvas) render.canvas.remove();
    };
  }, [gameId, width, height, fruitTypes, dangerLineY, gravity]);

  const spawnEffect = (x, y, color) => {
    const id = Math.random().toString(36).substr(2, 9);
    const particles = Array.from({ length: 8 }).map((_, i) => ({
      id: `${id}-${i}`,
      angle: (i / 8) * Math.PI * 2,
    }));
    setEffects(prev => [...prev, { id, x, y, color, particles }]);
    setTimeout(() => {
      setEffects(prev => prev.filter(e => e.id !== id));
    }, 500);
  };

  const spawnFruitInternal = (engine, x, y, index, isMerged = false) => {
    if (!engine) return;
    const fruit = fruitTypes[index];
    const body = Matter.Bodies.circle(x, y, fruit.radius, {
      label: index.toString(),
      restitution: 0.1,
      friction: 0,
      frictionStatic: 0, 
      frictionAir: 0.005,
      slop: 0,           
      density: 0.01,     
      render: { fillStyle: 'transparent' }
    });

    body.fruitEmoji = fruit.emoji;
    body.isMerging = isMerged;
    body.isNew = true;

    Matter.World.add(engine.world, body);
    
    setTimeout(() => { body.isNew = false; }, isMerged ? 400 : 2000);
    if (isMerged) setTimeout(() => { body.isMerging = false; }, 300);
  };

  const handleDrop = (e) => {
    if (gameOver || isPaused || !engineRef.current) return;
    const rect = sceneRef.current.getBoundingClientRect();
    const x = Math.max(fruitTypes[currentIndex].radius + 5, Math.min(width - fruitTypes[currentIndex].radius - 5, e.clientX - rect.left));
    
    spawnFruitInternal(engineRef.current, x, 50, currentIndex);
    setCurrentIndex(nextIndex);
    setNextIndex(Math.floor(Math.random() * 3));
  };

  const resetGame = () => {
    setScore(0);
    scoreRef.current = 0;
    setCurrentIndex(0);
    setNextIndex(Math.floor(Math.random() * 3));
    setGameOver(false);
    gameOverRef.current = false;
    setIsPaused(false);
    isPausedRef.current = false;
    setBodies([]);
    setEffects([]);
    setGameId(prev => prev + 1);
    if (onScoreChange) onScoreChange(0);
  };

  return (
    <div className="ff-container">
      {/* --- HEADER --- */}
      <div className="ff-header">
        <h1 className="ff-title">SYNTAXIC FUSION</h1>
        <div className="ff-stats">
          <div className="ff-stat-box">
            <span className="ff-stat-label">Score</span>
            <span className="ff-stat-value">{score}</span>
          </div>
          <div className="ff-stat-box">
            <span className="ff-stat-label">Next</span>
            <span className="ff-stat-value">{fruitTypes[nextIndex].emoji}</span>
          </div>
        </div>
      </div>

      {/* --- GAME BOX --- */}
      <div className="ff-game-box" style={{ width: width + 28, height: height + 28 }}>
        <div className="ff-danger-line" style={{ top: dangerLineY }}>
            <div className="ff-danger-dashed" />
            <span className="ff-danger-label">Danger Zone</span>
        </div>

        {!gameOver && (
          <div className="ff-guide-container" style={{ left: mousePos }}>
            <div className="ff-current-fruit">
                {fruitTypes[currentIndex].emoji}
            </div>
            <div className="ff-guide-line" />
          </div>
        )}

        <div 
          ref={sceneRef} 
          onClick={handleDrop}
          onMouseMove={(e) => {
            const rect = sceneRef.current.getBoundingClientRect();
            setMousePos(e.clientX - rect.left);
          }}
          className="ff-canvas-layer"
          style={{ width: `${width}px`, height: `${height}px` }}
        />

        <div className="ff-visual-layer">
          {bodies.map(body => (
            <div
              key={body.id}
              className={`ff-fruit-visual ${body.isMerging ? 'ff-animate-pop' : ''} ${body.inDanger ? 'ff-animate-danger' : ''}`}
              style={{
                left: body.x,
                top: body.y,
                width: body.radius * 3.2, 
                height: body.radius * 3.2,
                transform: body.isMerging ? 'none' : `translate(-50%, -50%) rotate(${body.angle}rad)`,
                fontSize: `${body.radius * 2.8}px`, 
                filter: body.inDanger ? '' : 'drop-shadow(0 4px 6px rgba(0,0,0,0.12))'
              }}
            >
              {body.emoji}
            </div>
          ))}
        </div>

        <div className="ff-effect-layer">
          {effects.map(effect => (
            <React.Fragment key={effect.id}>
              {effect.particles.map(p => (
                <div
                  key={p.id}
                  className="ff-particle"
                  style={{
                    left: effect.x,
                    top: effect.y,
                    backgroundColor: effect.color,
                    '--tx': `${Math.cos(p.angle) * 60}px`,
                    '--ty': `${Math.sin(p.angle) * 60}px`,
                  }}
                />
              ))}
            </React.Fragment>
          ))}
        </div>

        {isPaused && !gameOver && (
          <div className="ff-paused-overlay">
            <h2 className="ff-paused-title">PAUSED</h2>
            <p className="ff-paused-hint">Click resume to continue</p>
          </div>
        )}

        {gameOver && (
          <div className="ff-game-over">
            <div className="ff-over-icon">
                <span className="text-5xl">🍉</span>
            </div>
            <h2 className="ff-over-title">Game Over!</h2>
            <div className="ff-over-divider" />
            <p className="ff-over-score">Final Score: <span className="ff-score-highlight">{score}</span></p>
            <button 
              onClick={resetGame}
              className="ff-btn-retry"
            >
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      <div className="ff-footer">
        <p className="ff-version">
          v1.0.0 • Syntaxic Labs
        </p>
      </div>
    </div>
  );
});

export default FruitFusion;
