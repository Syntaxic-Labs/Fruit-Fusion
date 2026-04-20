import { useState, useRef } from 'react'
import FruitFusion from './FruitFusion'
import './App.css'

function App() {
  const [score, setScore] = useState(0)
  const gameRef = useRef(null)

  const handleScoreChange = (newScore) => {
    setScore(newScore)
  }

  const handleGameOver = (finalScore) => {
    console.log('Game Over! Final Score:', finalScore)
  }

  return (
    <div className="demo-container">
      <div className="demo-controls">
        <button onClick={() => gameRef.current?.reset()}>Reset Game</button>
        <button onClick={() => gameRef.current?.pause()}>Pause</button>
        <button onClick={() => gameRef.current?.resume()}>Resume</button>
        <button onClick={() => gameRef.current?.spawnFruit(200, 150, 4)}>Spawn Apple</button>
      </div>
      
      <FruitFusion 
        ref={gameRef}
        onScoreChange={handleScoreChange}
        onGameOver={handleGameOver}
      />
    </div>
  )
}

export default App
