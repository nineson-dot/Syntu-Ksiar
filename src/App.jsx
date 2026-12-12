
import { useState } from 'react'

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import AdminLayout from './layouts/AdminLayout.jsx'
import Dashboard from './pages/admin-panel/Dashboard.jsx'
import Categories from './pages/admin-panel/Categories.jsx'
import Products from './pages/admin-panel/Products.jsx'

const modules = [
  ['orders', 'Orders'],
  ['customers', 'Customers'],
  ['delivery-staff', 'Delivery Staff'],
  ['payments', 'Payments'],
  ['reports', 'Reports'],
  ['settings', 'Settings'],
]

function App() {

  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])

  return (

    <BrowserRouter>

      <Routes>

        <Route
          path="/"
          element={<Navigate to="/admin" replace />}
        />

        <Route path="/admin" element={<AdminLayout />}>

          <Route
            index
            element={<Dashboard />}
          />

          <Route
            path="categories"
            element={
              <Categories
                categories={categories}
                setCategories={setCategories}
                products={products}
              />
            }
          />

          <Route
            path="products"
            element={
              <Products
                products={products}
                setProducts={setProducts}
                categories={categories}
              />
            }
          />

          {modules.map(([path, title]) => (

            <Route
              key={path}
              path={path}
              element={
                <div>

                  <h1 className="text-3xl font-bold">
                    {title}
                  </h1>

                  <p className="mt-3">
                    This module will be developed next.
                  </p>

                </div>
              }
            />

          ))}

        </Route>

      </Routes>

    </BrowserRouter>

  )
}

export default App
