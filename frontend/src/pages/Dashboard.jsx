import React from 'react'
import Layout from '../components/Layout'
import LiveTranslation from '../components/LiveTranslation'

export const Dashboard = () => {
  return (
    <Layout>
      <div className="flex flex-col gap-6 animate-fade-in">
        <LiveTranslation />
      </div>
    </Layout>
  )
}
export default Dashboard
