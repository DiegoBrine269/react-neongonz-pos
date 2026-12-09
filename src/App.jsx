import {
    BrowserRouter,
    Navigate,
    Routes,
    Route,
    useParams,
} from 'react-router-dom';
import AppLayout from '@/layouts/AppLayout';
import { ProtectedRoute, GuestRoute } from '@/components/auth/RouteGuards';

import Dashboard from '@/pages/Dashboard/Dashboard';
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
                        <Route index element={<Dashboard />} />
                        <Route path="/orders">
                            <Route index element={<OrdersHistory />} />
                            <Route path="new" element={<Sales />} />
                            <Route path=":id" element={<OrderDetail />} />
                        </Route>

                        {/* Rutas viejas (/sales): redirigen a /orders */}
                        <Route path="/sales">
                            <Route
                                index
                                element={<Navigate to="/orders/new" replace />}
                            />
                            <Route
                                path="history"
                                element={<Navigate to="/orders" replace />}
                            />
                            <Route
                                path="history/:id"
                                element={<RedirectToOrder />}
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

/** /sales/history/:id → /orders/:id */
function RedirectToOrder() {
    const { id } = useParams();
    return <Navigate to={`/orders/${id}`} replace />;
}
