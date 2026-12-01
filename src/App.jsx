import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppLayout from '@/layouts/AppLayout';
import { ProtectedRoute, GuestRoute } from '@/components/auth/RouteGuards';

import Home from '@/pages/Home';
import Sales from '@/pages/Sales/Sales';
import OrdersHistory from '@/pages/Orders/OrdersHistory';
import OrderDetail from '@/pages/Orders/OrderDetail';
import CustomersList from '@/pages/Customers/CustomersList';
import CustomerForm from '@/pages/Customers/CustomerForm';
import ProductsList from '@/pages/Products/ProductsList';
import ProductForm from '@/pages/Products/ProductForm';
import Categories from '@/pages/Products/Categories';
import Units from '@/pages/Products/Units';
import Login from '@/pages/Auth/Login';
import Register from '@/pages/Auth/Register';
import NotFound from '@/pages/NotFound';

export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                {/* Solo visitantes */}
                <Route element={<GuestRoute />}>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                </Route>

                {/* Solo con sesión, dentro del layout con sidebar y header */}
                <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                        <Route index element={<Home />} />
                        <Route path="/sales">
                            <Route index element={<Sales />} />
                            <Route path="history" element={<OrdersHistory />} />
                            <Route
                                path="history/:id"
                                element={<OrderDetail />}
                            />
                        </Route>

                        <Route path="/products">
                            <Route index element={<ProductsList />} />
                            <Route path="new" element={<ProductForm />} />
                            <Route path=":id/edit" element={<ProductForm />} />
                            <Route path="categories" element={<Categories />} />
                            <Route path="units" element={<Units />} />
                        </Route>

                        <Route path="/customers">
                            <Route index element={<CustomersList />} />
                            <Route path="new" element={<CustomerForm />} />
                            <Route path=":id/edit" element={<CustomerForm />} />
                        </Route>
                    </Route>
                </Route>

                <Route element={<AppLayout />}>
                    <Route path="*" element={<NotFound />} />
                </Route>
            </Routes>
        </BrowserRouter>
    );
}
